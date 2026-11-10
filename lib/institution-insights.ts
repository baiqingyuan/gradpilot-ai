type Entry={title:string;url:string;checked:string};
const checked='2026-11-06';
const sources:Record<string,Entry[]>={
 '四川大学':[{title:'人工智能学院教授名录（部分）',url:'https://ai.scu.edu.cn/szdw1/js_j_.htm',checked:'2026-11-07'},{title:'研究生招生网',url:'https://yz.scu.edu.cn/home/index',checked},{title:'硕士专业目录',url:'https://yz.scu.edu.cn/sszyml',checked},{title:'教务处推免栏目',url:'https://jwc.scu.edu.cn/jxgl/tmyjs.htm',checked}],
 '北京大学':[{title:'计算机学院研究生招生',url:'https://cs.pku.edu.cn/zsxx/yjszs.htm',checked},{title:'计算机学院师资目录（部分）',url:'https://cs.pku.edu.cn/szdw/jyxl/amz/ALL/6.htm',checked}],
 '东南大学':[{title:'2027年硕士考试招生专业目录',url:'https://gsas.seu.edu.cn/ssmlcx2027/pages/index.html',checked:'2026-11-10'},{title:'硕士招生通知栏目',url:'https://yzb.seu.edu.cn/6676/list.htm',checked:'2026-11-10'}],
 '电子科技大学':[{title:'2027年硕士招生专业目录',url:'https://yzbm.uestc.edu.cn/zsml/sszsml/index/2027',checked:'2026-11-10'},{title:'研招重要通知栏目',url:'https://yz.uestc.edu.cn/index/zytz.htm',checked:'2026-11-10'}],
 '华东师范大学':[{title:'计算机科学与技术学院教师名录',url:'https://cs.ecnu.edu.cn/jzgml/list.htm',checked:'2026-11-10'}],
 '中山大学':[{title:'计算机学院2027年推免报名通知',url:'https://cse.sysu.edu.cn/node/3587',checked:'2026-11-10'}],
 '南开大学':[{title:'计算机与网安学院2027年推免预报名通知',url:'https://cc.nankai.edu.cn/2026/0709/c13297a600172/page.htm',checked:'2026-11-10'}],
 '海南大学':[{title:'网络安全与密码学部2027年推免介绍',url:'https://scs.hainanu.edu.cn/info/1017/8392.htm',checked:'2026-11-10'}],
 '北京交通大学':[{title:'计算机学院2027年推免预报名通知',url:'https://cs.bjtu.edu.cn/zsjy/yjszs3/yjszs_sszs/8ce8fda50ff4483fbac2176c12a33b2b.htm',checked:'2026-11-10'}],
 '大连理工大学':[{title:'计算机学院2027年推免章程',url:'https://cs.dlut.edu.cn/info/1256/6480.htm',checked:'2026-11-10'}],
 '北京师范大学':[{title:'人工智能学院2027年硕士招生目录',url:'https://yz.bnu.edu.cn/content/zyml/2027/ssxx_yxsm-040.html',checked:'2026-11-10'}],
 '浙江大学':[{title:'计算机学院研究生导师信息表（2026 年 1 月）',url:'https://www.cs.zju.edu.cn/_upload/article/files/d4/45/e46a2ca6469693738d84d1fffc3f/642ea7c2-932e-4023-b1bb-ce1618ee6c27.pdf',checked:'2026-11-10'}],
 '上海大学':[{title:'计算机工程与科学学院教师名录',url:'https://cs.shu.edu.cn/szdw/jsml.htm',checked:'2026-11-10'}],
 '上海交通大学':[{title:'2027年校本部硕士推免专业目录',url:'https://yzb.sjtu.edu.cn/post/3773',checked:'2026-11-10'}],
 '南京大学':[{title:'2027年硕士研究生招生目录（含专业）',url:'https://yzb.nju.edu.cn/e7/17/c47862a845591/page.htm',checked:'2026-11-07'},{title:'研究生招生简章目录',url:'https://yzb.nju.edu.cn/47862/list.htm',checked:'2026-11-07'}],
 '哈尔滨工业大学':[{title:'计算学部教师名录',url:'https://cs.hit.edu.cn/jsml/list.htm',checked:'2026-11-10'},{title:'2027年统考硕士招生目录',url:'https://yzb.hit.edu.cn/2026/0924/c22272a401989/page.htm',checked:'2026-11-07'}],
 '中国科学技术大学':[{title:'硕士招生简章目录',url:'https://yz.ustc.edu.cn/column/179',checked:'2026-11-07'}],
 '清华大学':[{title:'2027年硕士推免招生专业目录',url:'https://yzbm.tsinghua.edu.cn/publish/s01/s0103/detail/996743a2-3adb-4416-ac66-1e272055e0ae/1',checked:'2026-11-07'},{title:'研究生推免招生栏目',url:'https://yz.tsinghua.edu.cn/zsxx/sszs/tjms.htm',checked},{title:'计算机系师资目录（2020年）',url:'https://www.cs.tsinghua.edu.cn/szzk/jzgml.htm',checked}],
 'University College London':[{title:'机器学习 MSc 2027',url:'https://www.ucl.ac.uk/study/prospective-students/graduate/courses/machine-learning-msc',checked:'2026-11-10'},{title:'计算机科学 MSc（跨专业）2027',url:'https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computer-science-msc',checked:'2026-11-10'}],
 'University of Toronto':[{title:'MScAC 2027 申请',url:'https://mscac.utoronto.ca/apply/',checked:'2026-11-10'}],
 'University of Oxford':[{title:'高级计算机科学硕士项目',url:'https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science',checked},{title:'计算机系教师目录',url:'https://www.cs.ox.ac.uk/people/faculty.html',checked}],
 'Carnegie Mellon University':[{title:'计算机科学硕士申请',url:'https://csd.cs.cmu.edu/academics/masters/admissions',checked},{title:'计算机学院硕士项目目录',url:'https://www.cs.cmu.edu/education/masters/',checked}],
 'National University of Singapore':[{title:'计算硕士申请信息',url:'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/application/',checked},{title:'计算硕士费用',url:'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/fees/',checked}],
};
export function institutionSources(name:string):Entry[]{return sources[name]||[]}
