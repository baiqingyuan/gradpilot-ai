/** Official faculty entry points; links are not a verified supervisor or admissions list. */
export type FacultyDirectory={school:string;title:string;url:string;checked:string;scope:string};
export const facultyDirectories:FacultyDirectory[]=[
 ...[['js','教授'],['fjs','副教授'],['zljs','助理教授']].map(([path,title])=>({school:'厦门大学',title:`计算机系${title}目录`,url:`https://cs.xmu.edu.cn/szll/${path}.htm`,checked:'2026-11-13',scope:'职称分类名录，不等于当年招生名单'})),
 {school:'Carnegie Mellon University',title:'计算机系 Research & Tenure Faculty',url:'https://csd.cs.cmu.edu/people/research-tenure-faculty',checked:'2026-11-13',scope:'仅提供官网入口；采集环境无法核对访问规则，未接入自动目录'},
 ...[['js','教授'],['fjs','副教授'],['zljs','助理教授'],['yjy','研究员'],['fyjy','副研究员']].map(([path,title])=>({school:'山东大学',title:`计算机学院${title}名录`,url:`https://www.cs.sdu.edu.cn/szdw1/${path}.htm`,checked:'2026-11-10',scope:'官网按职称分类，招生资格和当年名额须核实'})),
 {school:'华中科技大学',title:'计算机学院首页学者风采',url:'https://cs.hust.edu.cn/',checked:'2026-11-10',scope:'首页展示的部分教授，不代表完整师资或当年招生名单'},
 {school:'北京大学',title:'计算机学院导师信息',url:'https://cs.pku.edu.cn/zsxx/yjszs/dsxx.htm',checked:'2026-11-07',scope:'计算机学院导师名单，具体周期须核实'},
 {school:'清华大学',title:'计算机系教师名录',url:'https://www.cs.tsinghua.edu.cn/szzk/jzgml.htm',checked:'2026-11-07',scope:'页面标注 2020 年更新，需核实时效'},
 {school:'北京航空航天大学',title:'计算机学院全体教师目录',url:'https://scse.buaa.edu.cn/szdw/qtjs.htm',checked:'2026-11-10',scope:'含不同职级，部分学院页面链接缺失'},
 {school:'南开大学',title:'计算机学院副教授与副研究员',url:'https://cc.nankai.edu.cn/fjswfyjy/list.htm',checked:'2026-11-10',scope:'官网副教授与副研究员目录；不等于当年招生名单'},
 {school:'南开大学',title:'计算机学院教授与研究员',url:'https://cc.nankai.edu.cn/13250/list.htm',checked:'2026-11-10',scope:'官网教授与研究员目录；不等于当年招生名单'},
 {school:'华东师范大学',title:'计算机科学与技术学院教师名录',url:'https://cs.ecnu.edu.cn/jzgml/list.htm',checked:'2026-11-10',scope:'含官网标注兼职教师；招生资格需核实'},
 {school:'浙江大学',title:'计算机学院研究生导师信息表（2026 年 1 月）',url:'https://www.cs.zju.edu.cn/_upload/article/files/d4/45/e46a2ca6469693738d84d1fffc3f/642ea7c2-932e-4023-b1bb-ce1618ee6c27.pdf',checked:'2026-11-10',scope:'仅提供 2026 年 1 月官方名单入口；导师资格和当前招生情况须核实'},
 {school:'上海大学',title:'计算机工程与科学学院教师名录',url:'https://cs.shu.edu.cn/szdw/jsml.htm',checked:'2026-11-10',scope:'含教授、副教授、讲师及实验系列，不代表招生资格'},
 {school:'上海交通大学',title:'计算机学院教师名录',url:'https://www.cs.sjtu.edu.cn/jiaoshiml',checked:'2026-11-07',scope:'计算机学院教师目录'},
 {school:'复旦大学',title:'教师名录（存档）',url:'https://cs.fudan.edu.cn/50021/list.htm',checked:'2026-11-07',scope:'官网标注为存档，需核实时效'},
 {school:'南京大学',title:'计算机学院师资队伍',url:'https://cs.nju.edu.cn/1651/listm.htm',checked:'2026-11-07',scope:'计算机学院师资目录'},
 {school:'南京大学',title:'计算机学院教授目录',url:'https://cs.nju.edu.cn/2639/listm.htm',checked:'2026-11-07',scope:'仅教授名录，研究方向需查看个人官网'},
 {school:'南京大学',title:'计算机学院副教授栏目',url:'https://cs.nju.edu.cn/2640/listm.htm',checked:'2026-11-07',scope:'栏目含高级讲师，研究方向需查看个人官网'},
 {school:'中国科学技术大学',title:'计算机学院教授目录',url:'https://cs.ustc.edu.cn/js_23235/listm1.htm',checked:'2026-11-07',scope:'仅教授目录，非全部师资'},
 {school:'中国科学技术大学',title:'计算机学院副教授目录',url:'https://cs.ustc.edu.cn/fjs_23239/list.htm',checked:'2026-11-07',scope:'仅副教授目录，非全部师资'},
 {school:'哈尔滨工业大学',title:'计算学部教师名录',url:'https://cs.hit.edu.cn/jsml/list.htm',checked:'2026-11-10',scope:'计算学部不同单位教师目录，包含实验中心与编辑部'},
 {school:'西安交通大学',title:'计算机学院硕士生导师',url:'https://www.cs.xjtu.edu.cn/szdw/sssds.htm',checked:'2026-11-07',scope:'硕士生导师栏目，具体周期须核实'},
 {school:'四川大学',title:'人工智能学院教授名录',url:'https://ai.scu.edu.cn/szdw1/js_j_.htm',checked:'2026-11-07',scope:'仅人工智能学院教授名录，非全部师资'},
 {school:'University of Oxford',title:'计算机系教师名录',url:'https://www.cs.ox.ac.uk/people/faculty.html',checked:'2026-11-07',scope:'计算机系教师目录'},
 {school:'University of Cambridge',title:'计算机系教师名录',url:'https://www.cst.cam.ac.uk/people/directory/faculty',checked:'2026-11-10',scope:'计算机系教师目录，包含官网标注荣休人员'},
];
export function directoriesFor(school:string){return facultyDirectories.filter(x=>x.school===school)}
