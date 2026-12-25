export type RadarCategory='四川大学推免资格'|'国内院校接收'|'海外申请';
export type RadarSource={id:string;category:RadarCategory;institution:string;title:string;description:string;url:string;verified:string;kind:'栏目入口'|'历史通知'|'项目官网'|'招生通知';published?:string};
// Each entry records its own manual verification date; some source pages are monitored separately.
export const radarSources:RadarSource[]=[
 {id:'scu-academic',category:'四川大学推免资格',institution:'四川大学教务处',title:'推免研究生信息栏目',description:'四川大学推免资格相关入口；栏目中部分内容较早，具体年级规则需向学院核实。',url:'https://jwc.scu.edu.cn/jxgl/tmyjs.htm',verified:'2026-12-25',kind:'栏目入口'},
 {id:'scu-notices',category:'四川大学推免资格',institution:'四川大学教务处',title:'教务处通知公告',description:'查看本科教学及学校通知；应结合计算机学院当届细则判断适用性。',url:'https://jwc.scu.edu.cn/tzgg.htm',verified:'2026-12-25',kind:'栏目入口'},
 {id:'scu-2013',category:'四川大学推免资格',institution:'四川大学教务处',title:'关于印发《四川大学推荐优秀应届本科毕业生免试攻读研究生的实施办法》的通知',description:'历史文件，用于了解规则框架；不代表现行或你所在年级的具体评分细则。',url:'https://jwc.scu.edu.cn/info/1041/7322.htm',verified:'2026-12-25',published:'2013',kind:'历史通知'},
 {id:'thu',category:'国内院校接收',institution:'清华大学研究生招生网',title:'推荐免试招生栏目',description:'目标院校接收端信息；具体专业、批次与当年条件请查院系通知。',url:'https://yz.tsinghua.edu.cn/zsxx/sszs/tjms.htm',verified:'2026-12-25',kind:'栏目入口'},
 {id:'pku',category:'国内院校接收',institution:'北京大学计算机学院',title:'研究生招生信息',description:'查看计算机学院夏令营、推免和研究生招生通知。',url:'https://cs.pku.edu.cn/zsxx/yjszs.htm',verified:'2026-12-25',kind:'栏目入口'},
 {id:'pku-hmt-2027',category:'国内院校接收',institution:'北京大学计算机学院',title:'北京大学计算机学院2027年港澳台硕士研究生和博士研究生招生说明',description:'面向香港、澳门及台湾地区申请者；网上报名及材料提交时间、资格要求请核对官网，不适用于一般内地推免。',url:'https://cs.pku.edu.cn/info/1051/6870.htm',verified:'2026-12-25',published:'2026-11-09',kind:'招生通知'},
 {id:'seu-masters-2027',category:'国内院校接收',institution:'东南大学研究生招生网',title:'2027年硕士考试招生专业目录',description:'东南大学硕士考试招生目录入口；院系、考试方式及报名条件请在官网核验，不代表推免资格。',url:'https://gsas.seu.edu.cn/ssmlcx2027/pages/index.html',verified:'2026-12-25',published:'2026-10-09',kind:'栏目入口'},
 {id:'uestc-masters-2027',category:'国内院校接收',institution:'电子科技大学研究生招生网',title:'2027年硕士研究生招生专业目录',description:'电子科技大学硕士招生目录入口；院系、招生方式和具体条件请在官网核验。',url:'https://yzbm.uestc.edu.cn/zsml/sszsml/index/2027',verified:'2026-12-25',published:'2026-10-08',kind:'栏目入口'},
 {id:'pku-2026',category:'国内院校接收',institution:'北京大学计算机学院',title:'北京大学计算机学院关于举办2026年优秀大学生夏令营的通知',description:'历史通知，供了解上一周期申请流程，不代表未来招生条件。',url:'https://cs.pku.edu.cn/info/1051/5810.htm',verified:'2026-12-25',published:'2026',kind:'历史通知'},
 {id:'cmu',category:'海外申请',institution:'Carnegie Mellon University',title:'MSCS 招生信息',description:'计算机科学硕士的申请流程、申请费和材料要求。',url:'https://csd.cs.cmu.edu/academics/masters/admissions',verified:'2026-12-25',kind:'项目官网'},
 {id:'nus',category:'海外申请',institution:'National University of Singapore',title:'MComp General Track 申请信息',description:'查看计算机硕士 General Track 申请时间、材料和申请费。',url:'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/application/',verified:'2026-12-25',kind:'项目官网'},
 {id:'nus-fees',category:'海外申请',institution:'National University of Singapore',title:'MComp General Track 费用',description:'项目学费、申请费与附加费用；金额可能发生变化。',url:'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/fees/',verified:'2026-12-25',kind:'项目官网'},
];
