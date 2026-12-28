export interface ChapterInfo {
  id: number;
  shortTitle: string;
  title: string;
  description: string;
  accent: string;
}

export const CHAPTERS: ChapterInfo[] = [
  {
    id: 1,
    shortTitle: "数据库系统",
    title: "数据库系统与体系结构",
    description: "数据管理、数据模型、三级模式与数据独立性",
    accent: "#d96c47"
  },
  {
    id: 2,
    shortTitle: "关系模型",
    title: "关系数据库基础",
    description: "关系模型、关系语言、完整性约束与关系代数",
    accent: "#267a70"
  },
  {
    id: 3,
    shortTitle: "SQL 语言",
    title: "关系数据库标准语言 SQL",
    description: "SQL 定义、查询、更新、空值处理与视图",
    accent: "#3e6fa8"
  },
  {
    id: 4,
    shortTitle: "数据库安全",
    title: "数据库安全性",
    description: "安全标准、授权回收、存取控制与审计",
    accent: "#9a5a8e"
  },
  {
    id: 5,
    shortTitle: "数据完整性",
    title: "数据库完整性",
    description: "实体完整性、参照完整性、用户定义约束与触发器",
    accent: "#bc7b2f"
  },
  {
    id: 6,
    shortTitle: "关系数据理论",
    title: "关系数据理论",
    description: "函数依赖、规范化、范式与模式分解",
    accent: "#5e75bd"
  },
  {
    id: 7,
    shortTitle: "数据库设计",
    title: "数据库设计",
    description: "需求分析、概念设计、逻辑设计、物理设计与实施",
    accent: "#496b58"
  }
];

export const KNOWLEDGE_TITLES: Record<string, string> = {
  "1.1": "数据库与数据管理基础",
  "1.2": "数据模型与概念模型",
  "1.3": "三级模式与数据独立性",
  "1.4": "数据库系统组成与人员",
  "2.1": "关系模型与键",
  "2.2": "关系数据语言",
  "2.3": "关系完整性约束",
  "2.4": "关系代数与关系运算",
  "3.1": "SQL 概览、特性与控制",
  "3.2": "多表查询与关系分析",
  "3.3": "模式、表、索引与约束",
  "3.4": "数据查询",
  "3.5": "数据更新",
  "3.6": "空值处理",
  "3.7": "视图",
  "4.0": "安全性基础",
  "4.1": "安全标准与级别",
  "4.2": "授权、回收与存取控制",
  "5": "完整性综合",
  "5.0": "完整性基础",
  "5.1": "实体完整性",
  "5.2": "参照完整性",
  "5.3": "用户定义完整性",
  "5.7": "触发器",
  "6.1": "规范化基础",
  "6.2": "函数依赖与范式",
  "7.1": "数据库设计流程",
  "7.2": "需求分析",
  "7.3": "概念结构设计",
  "7.4": "E-R 模型转换与逻辑设计",
  "7.5": "物理结构设计",
  "7.6": "实施与运行维护"
};

export const TYPE_ORDER = ["choice", "judge", "blank", "short"] as const;

export const TYPE_META = {
  choice: { label: "单选题", shortLabel: "选择", icon: "A" },
  judge: { label: "判断题", shortLabel: "判断", icon: "判" },
  blank: { label: "填空题", shortLabel: "填空", icon: "填" },
  short: { label: "简答题", shortLabel: "简答", icon: "简" }
} as const;

export function chapterInfo(id: number): ChapterInfo {
  return CHAPTERS.find((chapter) => chapter.id === id) ?? CHAPTERS[0];
}

export function knowledgeTitle(id: string): string {
  return KNOWLEDGE_TITLES[id] ?? `知识点 ${id}`;
}
