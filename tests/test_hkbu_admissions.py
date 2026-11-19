from datetime import date,timedelta
from unittest import TestCase

from service import hkbu_admissions as hkbu, monitor


def offer_page(*,missing=None,duplicate=None,conflict=False,unrelated='Not monitored'):
    items=list(hkbu.PROGRAMMES)
    header=''.join(f'<th>{heading}</th>' for heading in hkbu.HEADERS)
    rows=[]
    for i, slug in enumerate(items):
        if slug==missing:
            continue
        target=f'<a href="{hkbu.PROGRAMME_BASE}{slug}">Programme {i}</a>'
        cells=[target,'Full-time / Part-time','1 year / 2 years','English',
               'Local: HK$260,000<br>Non-local: HK$300,000','6 October 2026','23 July 2027','7 June 2027','Apply']
        row='<tr>'+''.join(f'<td>{cell}</td>' for cell in cells)+'</tr>'
        rows.append(row)
        if duplicate==slug:
            rows.append(row.replace('7 June 2027','8 June 2027') if conflict else row)
    return (f'<h1>Programmes On Offer (2027-28 Intake)</h1><table id="programmeTable"><tr>{header}</tr>'
            +''.join(rows)+f'<tr><td>{unrelated}</td></tr></table>').encode()


class HKBUAdmissionsTests(TestCase):
    def test_preserves_applicant_categories_and_ignores_identical_duplicates(self):
        rows=hkbu.parse_offers(offer_page(duplicate=next(iter(hkbu.PROGRAMMES))))
        self.assertEqual(len(rows),6)
        self.assertEqual(rows['daai']['local_deadline'],'2027-07-23')
        self.assertEqual(rows['daai']['nonlocal_deadline'],'2027-06-07')
        self.assertEqual(rows['daai']['fee'],'Local: HK$260,000 Non-local: HK$300,000')

    def test_rejects_conflicting_rows_missing_programmes_wrong_year_or_unverified_fees(self):
        slug=next(iter(hkbu.PROGRAMMES))
        for body in (
            offer_page(missing=slug),offer_page(duplicate=slug,conflict=True),
            offer_page().replace(b'2027-28 Intake',b'2026-27 Intake'),
            offer_page().replace(b'HK$260,000',b'Fee pending approval'),
        ):
            with self.assertRaises(ValueError):
                hkbu.parse_offers(body)

    def test_hash_changes_for_dates_but_ignores_a_change_to_an_unrelated_programme(self):
        key='hkbu-tpg-offers'
        initial=offer_page()
        self.assertEqual(monitor.source_digest(key,initial),
                         monitor.source_digest(key,offer_page(unrelated='New unrelated programme')))
        self.assertNotEqual(monitor.source_digest(key,initial),
                            monitor.source_digest(key,initial.replace(b'7 June 2027',b'8 June 2027')))

    def test_monitors_each_registered_page_within_a_rotation(self):
        start=date(2026,11,19)
        observed=[monitor.hkbu_sources(start+timedelta(days=day))[0]
                  for day in range(len(monitor.HKBU_ADMISSION_SOURCES))]
        self.assertCountEqual(observed,monitor.HKBU_ADMISSION_SOURCES)
