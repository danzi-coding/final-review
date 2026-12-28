// Paths are relative to the course directory. A topic links to a filtered bank.
// Shortcuts pair the original title and URL with their overview module.
window.reviewCourses = [
  {
    id: 'control', name: '自动控制原理', english: 'Automatic Control', count: '49 题',
    description: '从传递函数到根轨迹，理解系统的稳定性、快速性与准确性。',
    modules: [
      ['学习路线', '00_学习路线与知识体系.html', '建模、时域分析、根轨迹与公式速查'],
      ['题库练习', '01_复习题目.html', '25 道填空、18 道单选、6 道计算大题'],
      ['答案解析', '02_参考答案与解析.html', '逐题推导、解题步骤与自查清单']
    ],
    shortcuts: [
      ['拉氏变换对', '00_学习路线与知识体系.html#12-定义与基本变换对', '学习路线'],
      ['公式速查', '00_学习路线与知识体系.html#7-公式速查表', '学习路线'],
      ['计算题', '01_复习题目.html?type=calc', '题库练习'],
      ['易错点', '00_学习路线与知识体系.html#8-易错点总清单', '学习路线']
    ],
    topics: [
      ['基础概念', 'basic'], ['拉普拉斯变换', 'laplace'], ['传递函数与结构图', 'tf'],
      ['一阶与二阶系统', 'time'], ['稳定性与劳斯判据', 'stability'],
      ['稳态误差', 'error'], ['根轨迹', 'root']
    ]
  },
  {
    id: 'learning', name: '深度学习', english: 'Deep Learning', count: '209 题',
    description: '从张量和自动微分出发，掌握神经网络的构建、训练与优化。',
    modules: [
      ['知识体系', '00_知识点体系.html', '张量、损失函数、优化器、CNN 与代码模板'],
      ['题库练习', '01_复习题目.html', '28 道填空、90 道单选、48 道多选、43 道判断'],
      ['答案解析', '02_参考答案与解析.html', '按题型速查答案，逐题查看解析与记忆提示'],
      ['教材精读', '05_动手学深度学习.html', '《动手学深度学习》第 2 版，从基础模型到应用'],
      ['随机抽题', '06_随机抽题.html', '自选题型与数量，复练收藏和错题']
    ],
    shortcuts: [
      ['公式速查', '00_知识点体系.html#12-公式速查', '知识体系'],
      ['PyTorch 代码模板', '00_知识点体系.html#11-pytorch-代码模板', '知识体系'],
      ['注意力与 Transformer', '05_动手学深度学习.html#9-注意力与Transformer', '教材精读'],
      ['训练与评估', '00_知识点体系.html#3-数据-训练流程与评估', '知识体系']
    ],
    topics: [
      ['基础与实验常识', 'basic'], ['张量与广播', 'tensor'], ['自动微分与梯度', 'autograd'],
      ['数据与训练流程', 'data'], ['线性模型', 'linear'], ['MLP 与激活函数', 'mlp'],
      ['分类与损失', 'loss'], ['优化与正则化', 'optim'], ['泛化与 Dropout', 'gen'],
      ['CNN 与池化', 'cnn'], ['代码与综合', 'code']
    ]
  },
  {
    id: 'vision', name: '计算机视觉', english: 'Computer Vision', count: '233 题 · 10 项任务',
    description: '从图像特征到目标检测，串联视觉算法、计算方法与实验实践。',
    modules: [
      ['题库练习', '01_复习题目.html', '95 道单选、95 道判断、25 道文字简答、18 道计算'],
      ['答案解析', '02_参考答案与解析.html', '客观题解析与订正、教师简答精简版与计算题复核步骤'],
      ['随机抽题', '03_随机抽题.html', '按章节、模块与题型组合练习，自评文字简答和计算题'],
      ['计算题专项', '04_计算题专项.html', '20 道补充模拟题，附分步解析与自评'],
      ['实验与综述', '01_复习题目.html?module=task&group=module', '9 项实验与 1 项综述的要求和方法']
    ],
    shortcuts: [
      ['复习题', '01_复习题目.html?module=review', '题库练习'], ['文字简答题', '01_复习题目.html?type=short&group=chapter', '题库练习'], ['计算题', '01_复习题目.html?type=calc&group=chapter', '题库练习'],
      ['客观题自测', '03_随机抽题.html?module=review', '随机抽题'], ['文字简答自测', '03_随机抽题.html?type=short', '随机抽题'], ['计算题自测', '03_随机抽题.html?type=calc', '随机抽题'],
      ['角点检测', '04_计算题专项.html?chapter=3', '计算题专项'], ['特征匹配', '04_计算题专项.html?chapter=4', '计算题专项'], ['相机标定', '04_计算题专项.html?chapter=5', '计算题专项'],
      ['实验任务', '01_复习题目.html?type=lab', '实验与综述'], ['综述作业', '01_复习题目.html?type=essay', '实验与综述']
    ],
    chapters: ['概述', '图像基础', '图像特征', '图像匹配', '立体视觉', '图像分割', '图像分类', '目标检测', '视频分析']
  },
  {
    id: 'database', name: '数据库', english: 'Database Systems', count: '79 题',
    description: '从关系模型到数据库设计，用关系代数与 SQL 解决实际问题。',
    modules: [
      ['知识要求', '00_知识要求.html', '八章知识要求与对应练习'],
      ['题库练习', '01_复习题目.html', '判断、单选、填空、简答与综合应用'],
      ['答案解析', '02_参考答案与解析.html', '核对答案、运算结果与 SQL 写法'],
      ['随机抽题', '03_随机抽题.html', '按章节和题型组卷，支持自评与复练']
    ],
    shortcuts: [
      ['SQL 基础', '00_知识要求.html#ch3', '知识要求'], ['规范化', '00_知识要求.html#ch6', '知识要求'],
      ['关系代数', '01_复习题目.html?type=algebra', '题库练习'], ['SQL 应用', '01_复习题目.html?type=sql', '题库练习'],
      ['简答要点', '02_参考答案与解析.html?type=short', '答案解析'], ['设计题', '02_参考答案与解析.html?type=design', '答案解析'],
      ['客观题自测', '03_随机抽题.html?module=review', '随机抽题'], ['主观题自评', '03_随机抽题.html?module=homework', '随机抽题']
    ],
    chapters: ['绪论','关系数据库','关系数据库标准语言 SQL','数据库安全性','数据库完整性','关系数据理论','数据库设计','数据库编程']
  }
];
