"""Run every registered faculty refresh job with per-school isolation.

A blocked, timed-out, or redesigned official directory is recorded and the
remaining schools still run. Existing verified snapshots stay in the database
when a school fails closed.
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SERVICE = ROOT / 'service'

JOBS = (
 ('sutd', 'sutd_faculty.py', ()),
 ('smu', 'smu_faculty.py', ()),
 ('nus', 'nus_faculty.py', ()),
 ('ntu', 'ntu_faculty.py', ()),
 ('mpu', 'mpu_faculty.py', ()),
 ('cityu-macau', 'cityu_macau_faculty.py', ()),
 ('must', 'must_faculty.py', ()),
 ('macau', 'macau_faculty.py', ()),
 ('lingnan', 'lingnan_faculty.py', ()),
 ('polyu', 'polyu_faculty.py', ()),
 ('cityu', 'cityu_faculty.py', ()),
 ('cuhk', 'cuhk_faculty.py', ()),
 ('hku', 'hku_faculty.py', ()),
 ('hkust', 'hkust_faculty.py', ()),
 ('sustech', 'sustech_faculty.py', ()),
 ('npu', 'npu_faculty.py', ()),
 ('bit', 'bit_faculty.py', ()),
 ('csu', 'csu_faculty.py', ()),
 ('xjtu', 'xjtu_faculty.py', ()),
 ('whu', 'whu_faculty.py', ()),
 ('dlut', 'dlut_faculty.py', ()),
 ('seu', 'seu_faculty.py', ()),
 ('jlu', 'jlu_faculty.py', ()),
 ('xmu', 'xmu_faculty.py', ()),
 ('sdu', 'sdu_faculty.py', ()),
 ('hust', 'hust_faculty.py', ()),
 ('buaa', 'buaa_faculty.py', ()),
 ('nankai', 'nankai_faculty.py', ()),
 ('nankai-associate', 'nankai_faculty.py', ('--associate',)),
 ('ecnu', 'ecnu_faculty.py', ()),
 ('hit', 'hit_faculty.py', ()),
 ('shu', 'shu_faculty.py', ()),
 ('scu', 'scu_faculty.py', ()),
 ('nju', 'nju_faculty.py', ()),
 ('nju-associate', 'nju_faculty.py', ('--associate',)),
 ('ustc', 'ustc_faculty.py', ()),
 ('ustc-associate', 'ustc_faculty.py', ('--associate',)),
 ('oxford', 'oxford_faculty.py', ()),
 ('cambridge', 'cambridge_faculty.py', ()),
 ('pku', 'mentor_catalog.py', ()),
)

BLOCKED_MARKERS = (
 'http error 401', 'http error 403', 'http error 407', 'http error 412', 'http error 429',
 'robots disallows', 'access rules could not be confirmed', '验证', 'captcha',
)
TIMEOUT_MARKERS = ('timed out', 'timeout', 'temporarily unavailable', 'network is unreachable', 'connection reset')
REVIEW_MARKERS = (
 'unrecognised', 'unrecognized', 'unexpected', 'incomplete', 'did not match',
 'changed', 'missing', 'ambiguous', 'invalid',
)


def job_map():
    return {key: (script, args) for key, script, args in JOBS}


def classify_failure(output):
    text = (output or '').casefold()
    if any(marker in text for marker in BLOCKED_MARKERS):
        reason = next((line.strip() for line in output.splitlines() if line.strip()), 'blocked')
        return 'blocked', reason[:180]
    if any(marker in text for marker in TIMEOUT_MARKERS):
        reason = next((line.strip() for line in output.splitlines() if line.strip()), 'timeout')
        return 'blocked', reason[:180]
    if any(marker in text for marker in REVIEW_MARKERS):
        reason = next((line.strip() for line in output.splitlines() if line.strip()), 'needs review')
        return 'needs_review', reason[:180]
    reason = next((line.strip() for line in (output or '').splitlines() if line.strip()), 'refresh failed')
    return 'error', reason[:180]


def run_job(key, script, args, timeout=600):
    command = [sys.executable, str(SERVICE / script), *args]
    try:
        completed = subprocess.run(
            command, cwd=ROOT, capture_output=True, text=True, timeout=timeout, check=False,
        )
    except subprocess.TimeoutExpired as exc:
        output = ((exc.stdout or '') + '\n' + (exc.stderr or '')).strip()
        return {'school': key, 'status': 'blocked', 'detail': (output or 'faculty refresh timed out')[:180]}
    output = ((completed.stdout or '') + '\n' + (completed.stderr or '')).strip()
    if completed.returncode == 0:
        detail = next((line.strip() for line in (completed.stdout or '').splitlines() if line.strip()), 'refreshed')
        return {'school': key, 'status': 'ok', 'detail': detail[:180]}
    status, detail = classify_failure(output)
    return {'school': key, 'status': status, 'detail': detail}


def faculty_summary(results):
    counts = {'ok': 0, 'blocked': 0, 'needs_review': 0, 'error': 0}
    for row in results:
        counts[row['status']] = counts.get(row['status'], 0) + 1
    lines = [
        '## 全校师资统一刷新汇总',
        '',
        f"- 总计：{len(results)}",
        f"- 成功：{counts['ok']}",
        f"- 受限 blocked：{counts['blocked']}",
        f"- 待复核 needs_review：{counts['needs_review']}",
        f"- 错误 error：{counts['error']}",
        '',
    ]
    for status, label in (('blocked', '受限学校'), ('needs_review', '待复核学校'), ('error', '错误学校')):
        ids = [row['school'] for row in results if row['status'] == status]
        lines.append(f"{label}：{', '.join(ids) if ids else '无'}")
    return '\n'.join(lines) + '\n'


def write_step_summary(text):
    print(text, end='')
    path = os.environ.get('GITHUB_STEP_SUMMARY', '').strip()
    if path:
        with open(path, 'a', encoding='utf-8') as handle:
            handle.write(text if text.endswith('\n') else text + '\n')


def selected_jobs(only):
    if not only or only == 'all':
        return JOBS
    mapping = job_map()
    if only not in mapping:
        known = ', '.join(mapping)
        raise ValueError(f'unknown school key {only!r}; expected one of: {known}')
    script, args = mapping[only]
    return ((only, script, args),)


def run(only='all', runner=run_job):
    results = []
    for key, script, args in selected_jobs(only):
        try:
            row = runner(key, script, args)
        except Exception as exc:
            row = {'school': key, 'status': 'error', 'detail': str(exc)[:180]}
        results.append(row)
        print(f"{row['school']}: {row['status']}" + (f" ({row['detail']})" if row['detail'] else ''))
    write_step_summary(faculty_summary(results))
    succeeded = sum(1 for row in results if row['status'] == 'ok')
    return 0 if succeeded or not results else 1


def main(argv=None):
    parser = argparse.ArgumentParser(description='Refresh every registered faculty directory')
    parser.add_argument('--only', default='all', help='school key, or all')
    args = parser.parse_args(argv)
    try:
        return run(args.only)
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
