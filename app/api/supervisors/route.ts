import sydneyFaculty from '@/data/sydney-cs-faculty.json';
import unimelbFaculty from '@/data/unimelb-cis-faculty.json';
import sutdFaculty from '@/data/sutd-istd-faculty.json';
import smuFaculty from '@/data/smu-scis-faculty.json';
import nusFaculty from '@/data/nus-computing-faculty.json';
import ntuFaculty from '@/data/ntu-ccds-faculty.json';
import mpuFaculty from '@/data/mpu-fas-faculty.json';
import cityuMacauFaculty from '@/data/cityum-fds-faculty.json';
import mustFaculty from '@/data/must-cse-faculty.json';
import mustSupervisors from '@/data/must-cse-supervisors.json';
import umCscSeed from '@/data/um-csc-faculty.json';
import umAiSeed from '@/data/um-aix-faculty.json';
import umPhdSupervisors from '@/data/um-cs-phd-supervisors.json';
import eduhkFaculty from '@/data/eduhk-mit-faculty.json';
import lingnanSeed from '@/data/lingnan-sds-faculty.json';
import polyuCompSeed from '@/data/polyu-comp-faculty.json';
import polyuDsaiSeed from '@/data/polyu-dsai-faculty.json';
import cityCsSeed from '@/data/cityu-cs-faculty.json';
import cityDsSeed from '@/data/cityu-ds-faculty.json';
import cuhkSeed from '@/data/cuhk-cse-faculty.json';
import hkuCsSeed from '@/data/hku-cds-cs.json';
import hkuAiSeed from '@/data/hku-cds-ai.json';
import hkustSeed from '@/data/hkust-cse-regular.json';
import sustechSeed from '@/data/sustech-cse-full-time.json';
import npu1515Seed from '@/data/npu-1515-faculty.json';
import npu1519Seed from '@/data/npu-1519-faculty.json';
import npu1523Seed from '@/data/npu-1523-faculty.json';
import npu1527Seed from '@/data/npu-1527-faculty.json';
import npu1685Seed from '@/data/npu-1685-faculty.json';
import npu1533Seed from '@/data/npu-1533-faculty.json';
import bitDoctorSeed from '@/data/bit-cs-doctors.json';
import bitMasterSeed from '@/data/bit-cs-masters.json';
import csuSeed from '@/data/csu-computing-directory.json';
import xjtuSeed from '@/data/xjtu-cs-homepages.json';
import whuSeed from '@/data/whu-cs-faculty.json';
import dlutSeed from '@/data/dlut-cs-roster.json';
import seuSeed from '@/data/seu-faculty-by-research.json';
import jluSeed from '@/data/jlu-cs-tenure-track.json';
import {facultyCoverage} from '@/lib/faculty-coverage';
import xmuJs from '@/data/xmu-cs-js.json';
import xmuFjs from '@/data/xmu-cs-fjs.json';
import xmuZljs from '@/data/xmu-cs-zljs.json';
import {NextResponse} from 'next/server';
import {config} from '@/lib/admin';
import {inspectSnapshotSelection,type SourceSnapshot} from '@/lib/snapshot-selection';
import hit0Seed from '@/data/hit-cs-faculty.json';
import hit1Seed from '@/data/hit-software-faculty.json';
import hit2Seed from '@/data/hit-cyber-faculty.json';
import hit3Seed from '@/data/hit-ai-faculty.json';
import hit4Seed from '@/data/hit-lab-faculty.json';
import nankaiAssociateSeed from '@/data/nankai-cs-associate.json';
import nankaiSeed from '@/data/nankai-cs-professors.json';
import ecnuSeed from '@/data/ecnu-cs-faculty.json';
import shuSeed from '@/data/shu-cs-faculty.json';
import scuSeed from '@/data/scu-ai-faculty.json';
import ustcSeed from '@/data/ustc-cs-professors.json';
import ustcAssociateSeed from '@/data/ustc-cs-associate-professors.json';
import njuSeed from '@/data/nju-cs-professors.json';
import njuAssociateSeed from '@/data/nju-cs-associate-list.json';
import oxfordSeed from '@/data/oxford-cs-faculty.json';
import buaaSeed from '@/data/buaa-cs-faculty.json';
import cambridgeSeed from '@/data/cambridge-cs-faculty.json';
import hustSeed from '@/data/hust-cs-highlights.json';
import sduJs from '@/data/sdu-cs-js.json';
import sduFjs from '@/data/sdu-cs-fjs.json';
import sduZljs from '@/data/sdu-cs-zljs.json';
import sduYjy from '@/data/sdu-cs-yjy.json';
import sduFyjy from '@/data/sdu-cs-fyjy.json';
export const dynamic='force-dynamic';
type Snapshot=SourceSnapshot;
const specs:Record<string,{school:string;department:string;major:string;kind:'supervisor'|'faculty';reviewed?:true}>={
 'sydney-cs-faculty':{school:'University of Sydney',department:'计算机学院',major:'',kind:'faculty',reviewed:true},
 'unimelb-cis-faculty':{school:'University of Melbourne',department:'计算与信息系统学院',major:'',kind:'faculty',reviewed:true},
 'sutd-istd-faculty':{school:'Singapore University of Technology and Design',department:'信息系统技术与设计学部',major:'',kind:'faculty'},
 'smu-scis-faculty':{school:'Singapore Management University',department:'计算与信息系统学院',major:'',kind:'faculty'},
 'nus-computing-faculty':{school:'National University of Singapore',department:'计算学院',major:'',kind:'faculty'},
 'ntu-ccds-faculty':{school:'Nanyang Technological University',department:'计算与数据科学学院',major:'',kind:'faculty'},
 'mpu-fas-faculty':{school:'Macao Polytechnic University',department:'应用科学学院',major:'',kind:'faculty'},
 'cityum-fds-faculty':{school:'City University of Macau',department:'数据科学学院',major:'',kind:'faculty'},
 'must-cse-faculty':{school:'Macau University of Science and Technology',department:'计算机科学与工程学院',major:'',kind:'faculty'},
 'must-cse-supervisors':{school:'Macau University of Science and Technology',department:'计算机科学与工程学院 · 学位导师',major:'',kind:'supervisor'},
 'um-csc-faculty':{school:'University of Macau',department:'信息学院 · 计算机科学系',major:'',kind:'faculty'},
 'um-aix-faculty':{school:'University of Macau',department:'信息学院 · 人工智能系',major:'',kind:'faculty'},
 'um-cs-phd-supervisors':{school:'University of Macau',department:'信息学院 · 计算机科学博士',major:'计算机科学',kind:'supervisor',reviewed:true},
 'eduhk-mit-faculty':{school:'Education University of Hong Kong',department:'数学与资讯科技学系',major:'',kind:'faculty',reviewed:true},
 'lingnan-sds-faculty':{school:'Lingnan University',department:'数据科学学院',major:'',kind:'faculty'},
 'polyu-comp-faculty':{school:'Hong Kong Polytechnic University',department:'计算机系',major:'',kind:'faculty'},
 'polyu-dsai-faculty':{school:'Hong Kong Polytechnic University',department:'数据科学及人工智能系',major:'',kind:'faculty'},
 'cityu-cs-faculty':{school:'City University of Hong Kong',department:'计算机科学系',major:'',kind:'faculty'},
 'cityu-ds-faculty':{school:'City University of Hong Kong',department:'数据科学系',major:'',kind:'faculty'},
 'cuhk-cse-faculty':{school:'Chinese University of Hong Kong',department:'计算机科学与工程学系',major:'',kind:'faculty'},
 'hku-cds-cs':{school:'University of Hong Kong',department:'计算机科学学部',major:'',kind:'faculty'},
 'hku-cds-ai':{school:'University of Hong Kong',department:'人工智能与数据科学学部',major:'',kind:'faculty'},
 'hkust-cse-regular':{school:'Hong Kong University of Science and Technology',department:'计算机科学与工程学系',major:'',kind:'faculty'},
 'sustech-cse-full-time':{school:'南方科技大学',department:'计算机科学与工程系',major:'',kind:'faculty'},
 'npu-1515-faculty':{school:'西北工业大学',department:'计算机学院 · 智能计算系统系',major:'',kind:'faculty'},
 'npu-1519-faculty':{school:'西北工业大学',department:'计算机学院 · 计算机科学与软件系',major:'',kind:'faculty'},
 'npu-1523-faculty':{school:'西北工业大学',department:'计算机学院 · 计算机信息工程系',major:'',kind:'faculty'},
 'npu-1527-faculty':{school:'西北工业大学',department:'计算机学院 · 网络与机器人系统系',major:'',kind:'faculty'},
 'npu-1685-faculty':{school:'西北工业大学',department:'计算机学院 · 计算机基础教学与实验中心',major:'',kind:'faculty'},
 'npu-1533-faculty':{school:'西北工业大学',department:'计算机学院 · 高性能中心',major:'',kind:'faculty'},
 'bit-cs-doctors':{school:'北京理工大学',department:'计算机学院',major:'',kind:'faculty'},
 'bit-cs-masters':{school:'北京理工大学',department:'计算机学院',major:'',kind:'faculty'},
 'csu-computing-directory':{school:'中南大学',department:'计算机学院',major:'',kind:'faculty'},
 'xjtu-cs-homepages':{school:'西安交通大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'whu-cs-faculty':{school:'武汉大学',department:'计算机学院',major:'',kind:'faculty'},
 ...Object.fromEntries(['js','fjs','zljs'].map(c=>['xmu-cs-'+c,{school:'厦门大学',department:'计算机科学与技术系',major:'',kind:'faculty' as const}])),
 'jlu-cs-tenure-track':{school:'吉林大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'seu-faculty-by-research':{school:'东南大学',department:'计算机科学与工程学院／软件学院／人工智能学院联合名录',major:'',kind:'faculty'},
 'dlut-cs-roster':{school:'大连理工大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'pku-cs-supervisors':{school:'北京大学',department:'计算机学院',major:'计算机科学与技术',kind:'supervisor'},
 'hust-cs-highlights':{school:'华中科技大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 ...Object.fromEntries(['js','fjs','zljs','yjy','fyjy'].map(c=>['sdu-cs-'+c,{school:'山东大学',department:'计算机科学与技术学院',major:'',kind:'faculty' as const}])),
 'hit-cs-faculty':{school:'哈尔滨工业大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'hit-software-faculty':{school:'哈尔滨工业大学',department:'国家示范性软件学院',major:'',kind:'faculty'},
 'hit-cyber-faculty':{school:'哈尔滨工业大学',department:'网络空间安全学院',major:'',kind:'faculty'},
 'hit-ai-faculty':{school:'哈尔滨工业大学',department:'人工智能学院',major:'',kind:'faculty'},
 'hit-lab-faculty':{school:'哈尔滨工业大学',department:'实验中心',major:'',kind:'faculty'},
 'nankai-cs-associate':{school:'南开大学',department:'计算机学院',major:'',kind:'faculty'},
 'nankai-cs-professors':{school:'南开大学',department:'计算机学院',major:'',kind:'faculty'},
 'ecnu-cs-faculty':{school:'华东师范大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'shu-cs-faculty-v2':{school:'上海大学',department:'计算机工程与科学学院',major:'',kind:'faculty'},
 'scu-ai-faculty':{school:'四川大学',department:'人工智能学院',major:'',kind:'faculty'},
 'ustc-cs-professors':{school:'中国科学技术大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'ustc-cs-associate-professors':{school:'中国科学技术大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'nju-cs-professors':{school:'南京大学',department:'计算机学院',major:'',kind:'faculty'},
 'nju-cs-associate-list':{school:'南京大学',department:'计算机学院',major:'',kind:'faculty'},
 'oxford-cs-faculty':{school:'University of Oxford',department:'Department of Computer Science',major:'',kind:'faculty'},
 'buaa-cs-faculty-v2':{school:'北京航空航天大学',department:'计算机学院',major:'',kind:'faculty'},
 'cambridge-cs-faculty':{school:'University of Cambridge',department:'Department of Computer Science and Technology',major:'',kind:'faculty'},
};
const reviewedSeeds=[sydneyFaculty,unimelbFaculty,eduhkFaculty,umPhdSupervisors];
const seeds=[sutdFaculty,smuFaculty,nusFaculty,ntuFaculty,mpuFaculty,cityuMacauFaculty,mustFaculty,mustSupervisors,umCscSeed,umAiSeed,lingnanSeed,polyuCompSeed,polyuDsaiSeed,cityCsSeed,cityDsSeed,cuhkSeed,hkuCsSeed,hkuAiSeed,hkustSeed,sustechSeed,npu1515Seed,npu1519Seed,npu1523Seed,npu1527Seed,npu1685Seed,npu1533Seed,bitDoctorSeed,bitMasterSeed,csuSeed,xjtuSeed,whuSeed,dlutSeed,seuSeed,jluSeed,xmuJs,xmuFjs,xmuZljs,sduJs,sduFjs,sduZljs,sduYjy,sduFyjy,hustSeed,nankaiAssociateSeed,nankaiSeed,ecnuSeed,hit0Seed,hit1Seed,hit2Seed,hit3Seed,hit4Seed,shuSeed,scuSeed,ustcSeed,ustcAssociateSeed,njuSeed,njuAssociateSeed,oxfordSeed,buaaSeed,cambridgeSeed];
const expectedSources:Record<string,string>={...Object.fromEntries(seeds.map(s=>[s.source_key,s.source_url])),'pku-cs-supervisors':'https://cs.pku.edu.cn/zsxx/yjszs/dsxx.htm'};
function toRecords(snapshots:Snapshot[]){return snapshots.flatMap(snapshot=>{
 const spec=specs[snapshot.source_key];if(!spec||!Array.isArray(snapshot.entries))return [];
 return snapshot.entries.map(x=>({name:x.name,...spec,direction:x.direction,source_group:x.source_group||'',listed_role:x.role,profile_url:x.profile_url,source_url:snapshot.source_url,retrieved_at:snapshot.retrieved_at}));
})}
function supervisorResponse(status:'connected'|'partial',database:'connected'|'unconfigured'|'unreachable',snapshots:Snapshot[],rejected:string[],coverageOnly:boolean){
 const published=[...reviewedSeeds,...snapshots];
 const data={
  status,
  database,
  coverage:facultyCoverage(published,seeds,specs,rejected),
  warningSchools:[...new Set(rejected.map(key=>specs[key]?.school).filter(Boolean))],
 };
 const headers={'Cache-Control':status==='connected'?'public, max-age=300, s-maxage=3600':'no-store'};
 return NextResponse.json(coverageOnly?data:{...data,records:toRecords(published)},{headers});
}
export async function GET(request:Request){
 const coverageOnly=new URL(request.url).searchParams.get('view')==='coverage';
 const c=config();
 if(!c)return supervisorResponse('partial','unconfigured',seeds,[],coverageOnly);
 try{
  const sourceKeys=Object.keys(expectedSources);
  const r=await fetch(`${c.url}/rest/v1/official_supervisor_snapshots?select=source_key,source_url,entries,retrieved_at&source_key=in.(${sourceKeys.join(',')})&limit=${sourceKeys.length}`,{headers:{apikey:c.key},next:{revalidate:3600},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();
  const snapshots=await r.json();
  if(!Array.isArray(snapshots))throw Error();
  const selected=inspectSnapshotSelection(seeds,snapshots,expectedSources);
  return supervisorResponse('connected','connected',selected.snapshots,selected.rejectedKeys,coverageOnly);
 }catch{return supervisorResponse('partial','unreachable',seeds,[],coverageOnly)}
}
