import { useState, useMemo } from "react";
import type { Locale } from "./types";
import { translate } from "./cityPresentation";
import { useInView } from "./useInView";

interface Props {
  locale: Locale;
  onNavigate: (path: string) => void;
}

interface FAQ {
  category: string;
  source?: { label: string; url: string };
  q: { en: string; th: string; zh: string };
  a: { en: string; th: string; zh: string };
}

const CATEGORY_LABELS: Record<string, { en: string; th: string; zh: string }> = {
  "Reality Check": { en: "Reality Check", th: "ความจริงที่ต้องรู้", zh: "现实检验" },
  "About Smart City Thailand": { en: "About Smart City Thailand", th: "เกี่ยวกับเมืองอัจฉริยะไทย", zh: "关于泰国智慧城市" },
  "The 7 Smarts": { en: "The 7 Smarts", th: "7 เสาหลักอัจฉริยะ", zh: "7 大智慧支柱" },
  "Certification & Process": { en: "Certification & Process", th: "การรับรองและกระบวนการ", zh: "认证与流程" },
  "International": { en: "International", th: "ระหว่างประเทศ", zh: "国际合作" },
  "Methodology": { en: "Methodology", th: "วิธีการ", zh: "方法论" },
  "Governance": { en: "Governance", th: "ธรรมาภิบาล", zh: "治理" },
  "Accountability": { en: "Accountability", th: "ความรับผิดชอบ", zh: "问责" },
  "Investment & Economics": { en: "Investment & Economics", th: "การลงทุนและเศรษฐกิจ", zh: "投资与经济" },
  "Politics": { en: "Politics", th: "การเมือง", zh: "政治" },
  "Success": { en: "Success Stories", th: "กรณีสำเร็จ", zh: "成功案例" },
  "About SCITI": { en: "About SCITI", th: "เกี่ยวกับ SCITI", zh: "关于 SCITI" },
  "Using SCITI": { en: "Using SCITI", th: "การใช้งาน SCITI", zh: "如何使用 SCITI" },
  "Smart City is a Process": { en: "Smart City is a Process", th: "เมืองอัจฉริยะคือกระบวนการ", zh: "智慧城市是过程" },
  "What Makes a Good Smart City": { en: "What Makes a Good Smart City?", th: "เมืองอัจฉริยะที่ดีคืออะไร?", zh: "好的智慧城市是什么样的？" },
  "ASEAN Context": { en: "ASEAN Context", th: "บริบทอาเซียน", zh: "东盟背景" },
  "Design Thinking": { en: "Design Thinking Approach", th: "แนวทาง Design Thinking", zh: "设计思维方法" },
  "Smart or Not Smart": { en: "Smart or Not Smart?", th: "อัจฉริยะหรือไม่อัจฉริยะ?", zh: "智慧还是不智慧？" },
  "Official Measurement Standards": { en: "Official Measurement Standards", th: "มาตรฐานการวัดผลทางการ", zh: "官方测量标准" },
  "How Thailand Works": { en: "How Thailand Works", th: "กลไกรัฐไทยทำงานอย่างไร", zh: "泰国体制如何运作" },
  "The A-B-C-D Barriers": { en: "The A-B-C-D Barriers", th: "อุปสรรค A-B-C-D", zh: "A-B-C-D 四大障碍" },
  "For Foreign Partners": { en: "For Foreign Partners", th: "สำหรับพันธมิตรต่างประเทศ", zh: "致外国合作伙伴" },
};

function localiseCategory(category: string, locale: Locale): string {
  const label = CATEGORY_LABELS[category];
  return label ? translate(locale, label) : category;
}

const FAQS: FAQ[] = [
  // ─── Reality Check ───
  {
    category: "Reality Check",
    q: {
      en: "Why is a city certified but ranked 'Gamma'?",
      th: "ทำไมเมืองได้ตราสัญลักษณ์แต่ถูกจัดอยู่กลุ่ม Gamma?",
      zh: "为什么城市获得了认证但却被评为 Gamma？",
    },
    a: {
      en: "Certification acknowledges a plan. Our index measures the reality. depa's five certification criteria evaluate boundaries, infrastructure plans, CDP design, projects, and participation models — all on paper. SCITI measures what actually runs: operational sensors, open data feeds, citizen satisfaction, real environmental metrics. A city with a 100-page slide deck but zero operational sensors is 'Planned Gamma'.",
      th: "การรับรอง (Certification) คือการยอมรับ 'แผน' ตามเกณฑ์ 5 ข้อของ depa: ขอบเขต แผนโครงสร้างพื้นฐาน การออกแบบ CDP โครงการ และการมีส่วนร่วม — ทั้งหมดอยู่บนกระดาษ แต่ SCITI วัดสิ่งที่ทำงานจริง: เซ็นเซอร์ ข้อมูลเปิด ความพึงพอใจ และตัวชี้วัดสิ่งแวดล้อม",
      zh: "认证是对计划的认可。depa 的五项认证标准评估的是边界、基础设施计划、CDP 设计、项目和参与模型——都是纸上谈兵。SCITI 衡量的是实际运行的情况：运营传感器、开放数据、市民满意度、真实环境指标。",
    },
  },
  {
    category: "Reality Check",
    q: {
      en: "Does Thailand have a digital divide problem?",
      th: "ประเทศไทยมีปัญหาช่องว่างดิจิทัลไหม?",
      zh: "泰国存在数字鸿沟问题吗？",
    },
    a: {
      en: "Yes. Thailand has 92 million mobile subscribers (133% penetration) and 55 million active mobile internet users — impressive on paper. But household computer ownership outside Bangkok is only 21% (NSO 2023), far below the global average of 49%. This means 'smart city' services that require desktop or broadband access exclude most residents outside Bangkok and the EEC. The SCITI index reflects this by weighting Livability higher than Digital.",
      th: "ใช่ ไทยมี 92 ล้านเลขหมายมือถือ (อัตราการเข้าถึง 133%) และผู้ใช้เน็ตมือถือ 55 ล้านคน แต่ครัวเรือนนอกกรุงเทพฯ มีคอมพิวเตอร์เพียง 21% (สสช. 2566) ต่ำกว่าค่าเฉลี่ยโลก 49% มาก บริการ smart city ที่ต้องใช้บรอดแบนด์จึงเข้าไม่ถึงคนส่วนใหญ่นอกกรุงเทพฯ และ EEC",
      zh: "是的。泰国拥有9200万手机用户（渗透率133%）和5500万活跃移动互联网用户——但曼谷以外家庭电脑拥有率仅21%（NSO 2023），远低于全球49%的平均水平。这意味着需要桌面或宽带访问的“智慧城市”服务将大部分曼谷以外的居民排除在外。",
    },
  },
  {
    category: "Reality Check",
    q: {
      en: "What are the biggest challenges facing Thai smart cities?",
      th: "อะไรคืออุปสรรคใหญ่ที่สุดของเมืองอัจฉริยะไทย?",
      zh: "泰国智慧城市面临的最大挑战是什么？",
    },
    a: {
      en: "Five systemic issues: (1) Centralized bureaucracy — central government controls local planning, budgeting, and procurement; (2) Coordination failures between national policy and local execution; (3) Talent concentration in Bangkok — smaller cities lack digital skills; (4) The digital divide — only 21% household computer ownership; (5) Data quality — departments don't share data with each other, and city data platforms often go offline after the launch event.",
      th: "5 ปัญหาเชิงระบบ: (1) ระบบราชการรวมศูนย์ — ส่วนกลางคุมการวางแผน งบ และจัดซื้อ (2) การประสานงานล้มเหลวระหว่างนโยบายกลางกับท้องถิ่น (3) คนเก่งกระจุกในกรุงเทพฯ (4) ช่องว่างดิจิทัล — คอมพิวเตอร์ในบ้านแค่ 21% (5) คุณภาพข้อมูล — หน่วยงานไม่แชร์ข้อมูลกัน CDP มักล่มหลังงานเปิดตัว",
      zh: "五大系统性问题：(1) 中央集权官僚体制——中央控制地方规划、预算和采购；(2) 国家政策与地方执行之间协调失败；(3) 人才集中在曼谷；(4) 数字鸿沟——家庭电脑拥有率仅21%；(5) 数据质量——部门间不共享数据，城市数据平台往往在启动仪式后就下线了。",
    },
  },
  // ─── About Smart City Thailand ───
  {
    category: "About Smart City Thailand",
    q: {
      en: "What is Smart City Thailand and who runs it?",
      th: "Smart City Thailand คืออะไร ใครเป็นผู้ดูแล?",
      zh: "什么是泰国智慧城市计划？谁在运营？",
    },
    a: {
      en: "Smart City Thailand is a national program housed within depa (Digital Economy Promotion Agency), under the Ministry of Digital Economy and Society. depa was founded in 2017 and has led the work since; a steering committee order formally set up the Smart City Thailand Office in 2019. It is overseen by a National Steering Committee chaired by the Deputy Prime Minister, with ministers from Transport, Energy, and Digital Economy. depa serves as the hub connecting central government, local authorities, private sector, academia, and international partners.",
      th: "Smart City Thailand คือโปรแกรมระดับชาติ อยู่ภายใต้ depa (สำนักงานส่งเสริมเศรษฐกิจดิจิทัล) กระทรวงดิจิทัลฯ depa ก่อตั้งในปี 2017 และขับเคลื่อนงานนี้เรื่อยมา ส่วนสำนักงานเมืองอัจฉริยะจัดตั้งอย่างเป็นทางการตามคำสั่งคณะกรรมการขับเคลื่อนฯ ในปี 2019 กำกับดูแลโดยคณะกรรมการบริหารที่มีรองนายกรัฐมนตรีเป็นประธาน พร้อมรัฐมนตรีว่าการกระทรวงคมนาคม พลังงาน และดิจิทัลฯ",
      zh: "泰国智慧城市是一项国家计划，设在数字经济促进局（depa）内，隶属数字经济与社会部。depa 成立于2017年并一直推动这项工作，智慧城市泰国办公室于2019年依指导委员会命令正式设立。由副总理主持的国家指导委员会监管，成员包括交通部、能源部和数字经济部的部长。",
    },
  },
  {
    category: "About Smart City Thailand",
    q: {
      en: "When did Thailand start pursuing smart cities?",
      th: "ประเทศไทยเริ่มพัฒนาเมืองอัจฉริยะเมื่อไหร่?",
      zh: "泰国什么时候开始发展智慧城市？",
    },
    a: {
      en: "The concept was first introduced in 2003 by MICT, but didn't gain real traction until Thailand 4.0 launched in 2016. The 20-year National Strategy (2017-2036) formally established smart cities as a national priority. MICT was reorganized into MDES in 2017. Phuket was designated as the first official pilot, followed by Chiang Mai. depa, founded in 2017, has led the work since, and a steering committee order formally set up the Smart City Thailand Office within it in 2019.",
      th: "แนวคิดเมืองอัจฉริยะปรากฏครั้งแรกในปี 2003 โดยกระทรวง ICT แต่ไม่ได้รับแรงขับเคลื่อนจริงจนกระทั่ง Thailand 4.0 เปิดตัวในปี 2016 ยุทธศาสตร์ชาติ 20 ปี (2017-2036) กำหนดเมืองอัจฉริยะเป็นวาระแห่งชาติ ภูเก็ตเป็นเมืองนำร่องแรก ตามด้วยเชียงใหม่ depa ก่อตั้งในปี 2017 และขับเคลื่อนงานนี้เรื่อยมา ส่วนสำนักงานเมืองอัจฉริยะจัดตั้งอย่างเป็นทางการในปี 2019",
      zh: "这个概念最早由信息通信技术部于2003年提出，但直到2016年泰国4.0启动后才真正获得动力。20年国家战略（2017-2036）正式将智慧城市确立为国家优先事项。普吉岛被指定为第一个官方试点城市，随后是清迈。depa 成立于2017年并一直推动这项工作，智慧城市泰国办公室于2019年正式设立。",
    },
  },
  {
    category: "About Smart City Thailand",
    q: {
      en: "How many smart cities does Thailand have?",
      th: "ประเทศไทยมีเมืองอัจฉริยะกี่เมือง?",
      zh: "泰国有多少智慧城市？",
    },
    a: {
      en: "As of January 2026, there are 37 certified smart cities across 4 batches, plus dozens more in 'promotion' status. The national target is 105 smart cities by 2027, under depa's Smart City Master Plan 1 (2024-2027). SCITI tracks 118 cities total — all certified, promotion-phase, and registered candidates — because plans that never launch also deserve measurement.",
      th: "ณ เดือนมกราคม 2569 มีเมืองอัจฉริยะรับรองแล้ว 37 เมืองใน 4 รุ่น พร้อมอีกหลายสิบเมืองในสถานะ 'ส่งเสริม' เป้าหมายของประเทศคือ 105 เมืองภายในปี 2570 ตามแผนแม่บทเมืองอัจฉริยะฉบับที่ 1 (2567-2570) ของ depa SCITI ติดตาม 118 เมืองทั้งหมด เพราะแม้แต่แผนที่ไม่เคยเริ่มก็สมควรถูกวัด",
      zh: "截至2026年1月，共有37个经过4批认证的智慧城市，还有数十个处于「推广」阶段。根据depa智慧城市总体规划第1期（2024-2027），国家目标是到2027年建成105座智慧城市。SCITI追踪118个城市——包括已认证、推广阶段和注册候选城市——因为从未启动的计划也值得被衡量。",
    },
  },
  // ─── The 7 Smarts ───
  {
    category: "The 7 Smarts",
    q: {
      en: "What are the 7 smart domains in Thailand's framework?",
      th: "7 Smart ในกรอบเมืองอัจฉริยะไทยคืออะไร?",
      zh: "泰国框架中的7个智慧领域是什么？",
    },
    a: {
      en: "Thailand uses the 'Two-Five-Seven' system: (1) Smart Environment (mandatory for all, led by Ministry of Natural Resources); (2) Smart Economy (Ministry of Finance); (3) Smart Mobility (Ministry of Transport); (4) Smart Energy (Ministry of Energy); (5) Smart People (MDES); (6) Smart Living — covering health, safety, and built environment (Ministry of Interior); (7) Smart Governance (Office of Prime Minister). Each city chooses domains based on local needs but must include Environment.",
      th: "ไทยใช้ระบบ 'สอง-ห้า-เจ็ด': (1) Smart Environment (บังคับทุกเมือง, กระทรวงทรัพยากรฯ) (2) Smart Economy (กระทรวงการคลัง) (3) Smart Mobility (กระทรวงคมนาคม) (4) Smart Energy (กระทรวงพลังงาน) (5) Smart People (กระทรวงดิจิทัลฯ) (6) Smart Living — สุขภาพ ความปลอดภัย อาคาร (กระทรวงมหาดไทย) (7) Smart Governance (สำนักนายกฯ) แต่ละเมืองเลือกตามความต้องการ แต่ต้องมี Environment",
      zh: "泰国使用“二五七”体系：(1) 智慧环境（所有城市必选）(2) 智慧经济 (3) 智慧交通 (4) 智慧能源 (5) 智慧市民 (6) 智慧生活——涵盖健康、安全和建筑环境 (7) 智慧治理。每个城市根据需求选择领域，但必须包含环境。",
    },
  },
  {
    category: "The 7 Smarts",
    q: {
      en: "How does SCITI's 7 pillars differ from depa's 7 domains?",
      th: "7 เสาหลักของ SCITI ต่างจาก 7 Smart ของ depa อย่างไร?",
      zh: "SCITI的7个支柱与depa的7个领域有何不同？",
    },
    a: {
      en: "depa's 7 domains (Environment, Economy, Mobility, Energy, People, Living, Governance) are a planning framework — they help cities organize proposals. SCITI's 7 pillars (Livability, Economy, Safety, Wellbeing, Environment, Hospitality, Digital) are measurement pillars weighted by citizen impact. Livability (25%) and Economy (20%) carry the most weight because they reflect lived experience. Digital (5%) weighs least because connectivity without quality of life is just infrastructure theater.",
      th: "7 Smart ของ depa เป็นกรอบวางแผน ช่วยจัดทำข้อเสนอ ส่วน 7 เสาหลักของ SCITI (ความน่าอยู่ เศรษฐกิจ ความปลอดภัย คุณภาพชีวิต สิ่งแวดล้อม อัธยาศัย ดิจิทัล) เป็นเสาวัดผล ถ่วงน้ำหนักตามผลกระทบต่อประชาชน ความน่าอยู่ (25%) และเศรษฐกิจ (20%) หนักสุดเพราะสะท้อนชีวิตจริง ดิจิทัล (5%) น้อยสุดเพราะเน็ตเร็วที่ไม่มีคุณภาพชีวิตเป็นแค่โชว์โครงสร้างพื้นฐาน",
      zh: "depa的7个领域是规划框架——帮助城市组织提案。SCITI的7个支柱（宜居、经济、安全、福祉、环境、人文、数字）是按市民影响加权的测量支柱。宜居(25%)和经济(20%)权重最高因为反映了真实生活体验。数字(5%)权重最低因为没有生活质量的连接只是基础设施表演。",
    },
  },
  // ─── Certification & Process ───
  {
    category: "Certification & Process",
    q: {
      en: "How does a city become a certified smart city?",
      th: "เมืองต้องทำอย่างไรถึงจะได้รับรองเป็นเมืองอัจฉริยะ?",
      zh: "一个城市如何成为认证智慧城市？",
    },
    a: {
      en: "A city must meet five criteria: (1) Identify its boundaries, smart city type, vision, and goals through citizen participation; (2) Formulate an infrastructure plan for digital and physical assets; (3) Design a City Data Platform (CDP) with cybersecurity; (4) Build urban systems and projects matching its type; (5) Create a management model with public participation. After endorsement by the National Steering Committee, the city becomes a 'depa Smart City Promotional Area.'",
      th: "เมืองต้องผ่านเกณฑ์ 5 ข้อ: (1) กำหนดขอบเขต ประเภท วิสัยทัศน์ และเป้าหมาย ผ่านการมีส่วนร่วมของประชาชน (2) จัดทำแผนพัฒนาโครงสร้างพื้นฐานทั้งดิจิทัลและกายภาพ (3) ออกแบบ City Data Platform (CDP) พร้อมระบบรักษาความปลอดภัยไซเบอร์ (4) สร้างระบบเมืองและโครงการ (5) สร้างโมเดลบริหารจัดการแบบมีส่วนร่วม",
      zh: "城市必须满足五项标准：(1) 通过市民参与确定边界、类型、愿景和目标；(2) 制定数字和实体基础设施计划；(3) 设计带网络安全的城市数据平台(CDP)；(4) 建设与类型匹配的城市系统和项目；(5) 创建有公众参与的管理模式。",
    },
  },
  {
    category: "Certification & Process",
    q: {
      en: "What is a City Data Platform (CDP)?",
      th: "City Data Platform (CDP) คืออะไร?",
      zh: "什么是城市数据平台(CDP)？",
    },
    a: {
      en: "The CDP is the nerve center of a smart city — it integrates data from all city systems (sensors, open data, citizen reports) to give a holistic real-time view of the city's condition. It powers analytics, business intelligence, open data for citizens, and Intelligent Operations Centers (IOCs). Designing a CDP is one of the five mandatory criteria for Thailand's smart city certification. In practice, many CDPs go offline after the launch event, which is why SCITI penalizes cities with non-functional platforms.",
      th: "CDP คือศูนย์ประสาทของเมืองอัจฉริยะ — รวมข้อมูลจากทุกระบบ (เซ็นเซอร์ ข้อมูลเปิด รายงานพลเมือง) เพื่อให้เห็นภาพรวมเมืองแบบเรียลไทม์ ใช้วิเคราะห์ข้อมูล, BI, ข้อมูลเปิดสำหรับพลเมือง และศูนย์ปฏิบัติการอัจฉริยะ (IOC) ในทางปฏิบัติ CDP หลายแห่งล่มหลังงานเปิดตัว ซึ่งเป็นเหตุที่ SCITI ลงโทษเมืองที่แพลตฟอร์มไม่ทำงาน",
      zh: "CDP是智慧城市的神经中枢——它整合所有城市系统（传感器、开放数据、市民报告）的数据，提供城市状况的实时全景。它支持分析、商业智能、市民开放数据和智能运营中心(IOC)。设计CDP是泰国智慧城市认证的五个必要标准之一。实际上，许多CDP在启动仪式后就下线了，这就是SCITI对平台不运作的城市进行惩罚的原因。",
    },
  },
  // ─── International Collaboration ───
  {
    category: "International",
    q: {
      en: "What is the ASEAN Smart Cities Network (ASCN)?",
      th: "ASEAN Smart Cities Network (ASCN) คืออะไร?",
      zh: "东盟智慧城市网络(ASCN)是什么？",
    },
    a: {
      en: "ASCN was established in 2018 as a regional platform for ASEAN Member States to share smart city best practices. Its primary goal is improving quality of life through technology for sustainable urban development. Thai cities like Bangkok, Phuket, Chonburi, and Chiang Mai are active members. The network connects with partners including Japan (ASEAN-Japan Smart Cities Network), Australia (ASUS project via UN-Habitat), the UK (Global Future Cities Programme), and Mastercard (City Possible initiative).",
      th: "ASCN ก่อตั้งปี 2018 เป็นแพลตฟอร์มระดับภูมิภาคให้ชาติอาเซียนแลกเปลี่ยนแนวปฏิบัติเมืองอัจฉริยะ เมืองไทยที่ร่วมได้แก่ กรุงเทพฯ ภูเก็ต ชลบุรี เชียงใหม่ เครือข่ายเชื่อมกับญี่ปุ่น ออสเตรเลีย (โครงการ ASUS ผ่าน UN-Habitat) สหราชอาณาจักร (GFCP) และ Mastercard",
      zh: "ASCN成立于2018年，是东盟成员国共享智慧城市最佳实践的区域平台。曼谷、普吉、春武里和清迈等泰国城市是活跃成员。该网络与日本（东盟-日本智慧城市网络）、澳大利亚（通过联合国人居署的ASUS项目）、英国（全球未来城市计划）和万事达卡等合作伙伴相连。",
    },
  },
  {
    category: "International",
    q: {
      en: "What is the ASUS project and how does it involve Thai cities?",
      th: "โครงการ ASUS คืออะไร เกี่ยวข้องกับเมืองไทยอย่างไร?",
      zh: "ASUS项目是什么？泰国城市如何参与？",
    },
    a: {
      en: "ASUS (Accelerating the Implementation of the ASEAN Sustainable Urbanisation Strategy) is a multi-phase project funded by the Australian government and implemented by UN-Habitat. In Phase II, two Thai cities participate: Nakhon Si Thammarat (solid waste management) and Chiang Mai (safety and security with digital tools). It uses participatory methodology with strong emphasis on Gender Equality, Disability, and Social Inclusion (GEDSI).",
      th: "ASUS (Accelerating the Implementation of the ASEAN Sustainable Urbanisation Strategy) เป็นโครงการหลายเฟสโดยรัฐบาลออสเตรเลียผ่าน UN-Habitat เฟส 2 มี 2 เมืองไทย: นครศรีธรรมราช (จัดการขยะ) และเชียงใหม่ (ความปลอดภัยด้วยเครื่องมือดิจิทัล) เน้นกระบวนการมีส่วนร่วมและความเสมอภาค",
      zh: "ASUS（加速实施东盟可持续城镇化战略）是由澳大利亚政府资助、联合国人居署实施的多阶段项目。第二阶段有两个泰国城市参与：洛坤府（固体废物管理）和清迈（用数字工具提升安全）。该项目采用参与式方法，强调性别平等、残疾人和社会包容(GEDSI)。",
    },
  },
  // ─── Methodology ───
  {
    category: "Methodology",
    q: {
      en: "Why is 'Livability' weighted higher than 'Digital'?",
      th: "ทำไม 'ความน่าอยู่' ถึงน้ำหนักเยอะกว่า 'ดิจิทัล'?",
      zh: "为什么“宜居”的权重高于“数字”？",
    },
    a: {
      en: "Technology is a tool, not the objective. depa's own definition says a smart city should 'achieve citizen's quality of life and happiness as well as sustainability.' A smart city with 5G but broken sidewalks is a failure. We weight Livability at 25% because a city must function for its citizens before it can be 'Smart'. Digital at 5% reflects this: connectivity without quality of life is infrastructure theater.",
      th: "เทคโนโลยีคือเครื่องมือ ไม่ใช่เป้าหมาย depa เองนิยามเมืองอัจฉริยะว่าต้อง 'บรรลุคุณภาพชีวิตและความสุขของพลเมือง' เมืองที่มี 5G แต่ทางเท้าพังคือความล้มเหลว ความน่าอยู่ 25% เพราะเมืองต้องทำงานได้จริงเพื่อประชาชนก่อน ดิจิทัล 5% สะท้อนว่าเน็ตเร็วที่ไม่มีคุณภาพชีวิตเป็นแค่โชว์",
      zh: "技术是工具，不是目标。depa自己的定义说智慧城市应该'实现市民的生活质量、幸福和可持续性'。拥有5G但人行道破损的城市是失败的。宜居25%因为城市必须先为市民服务才能称'智慧'。数字5%反映了这一点：没有生活质量的连接只是基础设施表演。",
    },
  },
  {
    category: "Methodology",
    q: {
      en: "What is the Data Confidence score?",
      th: "คะแนนความเชื่อมั่นของข้อมูลคืออะไร?",
      zh: "什么是数据置信得分？",
    },
    a: {
      en: "It is a separate disclosure score built from core metric coverage (65%), extended coverage (15%), provenance density (10%), and freshness (10%). It never multiplies or changes the composite. Its job is to tell readers how much trust to place in the published assessment.",
      th: "เป็นคะแนนเปิดเผยข้อมูลที่คำนวณแยกต่างหาก จากความครบถ้วนของตัวชี้วัดหลัก 65% ตัวชี้วัดเสริม 15% ความหนาแน่นของแหล่งที่มา 10% และความสดใหม่ 10% คะแนนนี้ไม่คูณหรือเปลี่ยนคะแนนรวม หน้าที่คือบอกผู้อ่านว่าควรให้น้ำหนักความเชื่อถือต่อการประเมินที่เผยแพร่มากเพียงใด",
      zh: "这是单独披露的得分，由核心指标覆盖度（65%）、扩展覆盖度（15%）、溯源密度（10%）和时效性（10%）构成。它不会乘算或改变综合分，只用于告诉读者应当多大程度信任已发布评估。",
    },
  },
  {
    category: "Methodology",
    q: {
      en: "What is the PPPP model?",
      th: "โมเดล PPPP คืออะไร?",
      zh: "什么是PPPP模式？",
    },
    a: {
      en: "PPPP stands for People-Public-Private-Partnership — an extension of PPP that puts 'People' first. The concept, central to Thailand's smart city approach, means citizens define their own needs 'from within' rather than having solutions imposed top-down. The process of citizen engagement is as important as the result. This was formalized after multiple global smart city projects failed due to lack of community input.",
      th: "PPPP ย่อมาจาก People-Public-Private-Partnership — ขยายจาก PPP โดยเพิ่ม 'People' เป็นอันดับแรก แนวคิดนี้เป็นหัวใจของเมืองอัจฉริยะไทย หมายความว่าพลเมืองกำหนดความต้องการ 'จากภายใน' ไม่ใช่ถูกกำหนดจากบนลงล่าง กระบวนการมีส่วนร่วมสำคัญเท่ากับผลลัพธ์",
      zh: "PPPP代表人民-公共-私营-伙伴关系——是PPP的扩展，将'人民'放在首位。这个概念是泰国智慧城市方法的核心，意味着市民'从内部'定义自己的需求，而不是被自上而下地强加解决方案。市民参与的过程与结果同样重要。",
    },
  },
  // ─── Governance & Players ───
  {
    category: "Governance",
    q: {
      en: "What are City Development Corporations (CDCs)?",
      th: "City Development Corporations (CDCs) คืออะไร?",
      zh: "什么是城市发展公司(CDC)？",
    },
    a: {
      en: "CDCs are public-private partnership entities supported by national legislation. Nearly 20 CDCs have been established across Thailand, most notably in Khon Kaen, Phuket, and Chonburi. They supplement local budgets, give municipalities more financial autonomy, and provide an entry point for private companies to participate in smart city development. The Khon Kaen CDC (KKTS) is often cited as the most active — it's driving the city's LRT project through a private-sector-led model unique in Thailand.",
      th: "CDC คือหน่วยงานความร่วมมือรัฐ-เอกชนตามกฎหมาย มี CDC เกือบ 20 แห่งทั่วไทย โดยเฉพาะขอนแก่น ภูเก็ต ชลบุรี ช่วยเสริมงบท้องถิ่น เพิ่มอิสระทางการเงิน และเปิดช่องให้เอกชนร่วมพัฒนาเมือง CDC ขอนแก่น (KKTS) เป็นตัวอย่างที่กระตือรือร้นที่สุด กำลังขับเคลื่อนรถไฟฟ้า LRT แบบเอกชนนำ",
      zh: "CDC是有国家立法支持的公私合作实体。泰国已建立近20个CDC，最著名的在孔敬、普吉和春武里。它们补充地方预算，赋予市政府更多财务自主权。孔敬CDC(KKTS)经常被引用为最活跃的——它正通过泰国独特的私营部门主导模式推动城市的轻轨项目。",
    },
  },
  {
    category: "Governance",
    q: {
      en: "What role does depa play beyond certification?",
      th: "depa มีบทบาทอะไรนอกจากการรับรอง?",
      zh: "depa在认证之外还发挥什么作用？",
    },
    a: {
      en: "depa is the central hub of Thailand's smart city ecosystem. Beyond certification, it: (1) develops policy, regulations, and incentives; (2) generates demand through city enrollment; (3) provides supply-side support through startup incubation and SME programs; (4) coordinates with BOI for tax incentives and Smart Visas for foreign talent; (5) operates technology sandboxes for testing innovations; (6) connects Thai cities with international partners across ASEAN, Japan, UK, Australia, and the US.",
      th: "depa เป็นศูนย์กลางระบบนิเวศเมืองอัจฉริยะ นอกจากรับรองแล้ว ยังทำ: (1) พัฒนานโยบาย กฎระเบียบ แรงจูงใจ (2) สร้างอุปสงค์ผ่านการลงทะเบียนเมือง (3) สนับสนุนฝั่ง supply ผ่านบ่มเพาะสตาร์ทอัพ (4) ประสานกับ BOI เรื่องสิทธิภาษีและ Smart Visa (5) ดำเนินการ sandbox ทดสอบเทคโนโลยี (6) เชื่อมเมืองไทยกับพันธมิตรระหว่างประเทศ",
      zh: "depa是泰国智慧城市生态系统的中心枢纽。除认证外，它还：(1)制定政策、法规和激励措施；(2)通过城市注册创造需求；(3)通过创业孵化和中小企业项目提供供给侧支持；(4)与BOI协调税收优惠和外国人才智慧签证；(5)运营技术沙盒测试创新；(6)将泰国城市与东盟、日本、英国、澳大利亚和美国的国际伙伴联系起来。",
    },
  },
  // ─── Accountability ───
  {
    category: "Accountability",
    q: {
      en: "What happens if a city's data is outdated?",
      th: "จะเกิดอะไรขึ้นถ้าข้อมูลของเมืองล้าสมัย?",
      zh: "如果城市的数据过时了会怎样？",
    },
    a: {
      en: "Its confidence label drops; the composite does not. SCITI reports freshness, coverage, and provenance separately so stale evidence remains visible instead of secretly changing the ranking. A pillar score changes only when the research assessment is updated with new evidence.",
      th: "ค่าความเชื่อมั่นจะลดลง แต่คะแนนรวมไม่เปลี่ยน SCITI รายงานความสดใหม่ ความครบถ้วน และแหล่งที่มาแยกต่างหาก เพื่อให้ข้อมูลล้าสมัยยังมองเห็นได้ โดยไม่แอบเปลี่ยนอันดับ คะแนนเสาหลักจะเปลี่ยนก็ต่อเมื่อปรับการประเมินวิจัยด้วยหลักฐานใหม่",
      zh: "置信标签会下降，但综合分不会。SCITI 将时效性、覆盖度和溯源信息分开报告，让陈旧证据保持可见，而不是暗中改写排名。只有研究评估依据新证据更新时，支柱分才会改变。",
    },
  },
  // ─── Politics ───
  {
    category: "Politics",
    q: {
      en: "Is this index critical of the government?",
      th: "ดัชนีนี้โจมตีรัฐบาลหรือเปล่า?",
      zh: "这个指数是在批评政府吗？",
    },
    a: {
      en: "This index is honest, not hostile. depa created the framework and momentum; SCITI provides a transparent comparison layer. The method, source registry, confidence model, and exports are public so cities can challenge errors with better evidence. Accurate reflection is more useful than applause.",
      th: "ดัชนีนี้จริงใจ ไม่ได้เป็นศัตรู depa เป็นผู้สร้างกรอบและแรงขับเคลื่อน ส่วน SCITI เพิ่มชั้นการเปรียบเทียบที่โปร่งใส ระเบียบวิธี ทะเบียนแหล่งข้อมูล โมเดลความเชื่อมั่น และไฟล์ส่งออกเปิดเผยต่อสาธารณะ เพื่อให้เมืองโต้แย้งข้อผิดพลาดด้วยหลักฐานที่ดีกว่าได้ การสะท้อนที่แม่นยำมีประโยชน์กว่าเสียงปรบมือ",
      zh: "这个指数追求诚实，而非敌对。depa 建立框架并推动进展，SCITI 则提供透明的比较层。方法、来源名录、置信模型和导出文件均公开，城市可以用更好的证据纠正错误。准确的映照比掌声更有用。",
    },
  },
  // ─── Success Stories ───
  {
    category: "Success",
    q: {
      en: "Which city is the best model for Thailand?",
      th: "เมืองไหนที่เป็นต้นแบบที่ดีที่สุดสำหรับไทย?",
      zh: "哪个城市是泰国的最佳榜样？",
    },
    a: {
      en: "No single one, but Nakhon Si Thammarat is the case we study most. The municipality reports a flood warning up to 10 hours ahead and 92% user satisfaction; neither figure has been independently audited. What other cities can copy is the method: start from a local problem and use technology the city can afford to run.",
      th: "ไม่มีเมืองเดียวที่ดีที่สุด แต่นครศรีธรรมราชคือกรณีที่เราศึกษามากที่สุด เทศบาลรายงานว่าเตือนน้ำท่วมล่วงหน้าได้ถึง 10 ชั่วโมง และผู้ใช้พึงพอใจ 92% ตัวเลขทั้งสองยังไม่ผ่านการตรวจสอบอิสระ สิ่งที่เมืองอื่นนำไปใช้ได้คือวิธีทำงาน เริ่มจากปัญหาในพื้นที่ แล้วใช้เทคโนโลยีที่เมืองดูแลเองไหว",
      zh: "没有唯一的最佳城市，但洛坤是我们研究最多的案例。市政府称可提前最多 10 小时发出洪水预警，用户满意度为 92%；这两个数字均未经独立审计。其他城市可以借鉴的是方法：从本地问题出发，采用城市自己负担得起的技术。",
    },
  },
  {
    category: "Success",
    q: {
      en: "What are Thailand's showcase pilot cities?",
      th: "เมืองนำร่องตัวอย่างของไทยมีอะไรบ้าง?",
      zh: "泰国的示范试点城市有哪些？",
    },
    a: {
      en: "Phuket — first official pilot, tourism revitalization via the 'Phuket Sandbox' with 5G integration. Chiang Mai — early pilot focused on safety and digital tools. Khon Kaen — 'Living Lab' for health tech modernization, private-sector-led LRT via the KKTS consortium. Mae Moh (Lampang) — clean energy hub by EGAT. Wang Chan Valley (Rayong) — EEC technology hub. Samyan (Bangkok) — innovation-focused urban district. Each demonstrates a different model: tourism, health, energy, industry, or innovation.",
      th: "ภูเก็ต — นำร่องแรก ฟื้นฟูท่องเที่ยวผ่าน 'Phuket Sandbox' + 5G เชียงใหม่ — นำร่องด้านความปลอดภัย + ดิจิทัล ขอนแก่น — Living Lab สุขภาพ + LRT โดยเอกชนผ่าน KKTS แม่เมาะ (ลำปาง) — ศูนย์พลังงานสะอาดโดย กฟผ. วังจันทร์ (ระยอง) — เทคโนโลยี EEC สามย่าน (กรุงเทพฯ) — นวัตกรรมเมือง",
      zh: "普吉——第一个官方试点，通过'普吉沙盒'和5G整合振兴旅游业。清迈——早期试点专注安全和数字工具。孔敬——健康技术现代化'实验室'，私营主导的轻轨。湄末（南邦）——泰国电力局清洁能源中心。旺湛谷（罗勇）——EEC技术中心。三眼井（曼谷）——创新城市区。每个展示不同模式。",
    },
  },
  {
    category: "Success",
    q: {
      en: "What is Thailand Smart City Week?",
      th: "Thailand Smart City Week คืออะไร?",
      zh: "什么是泰国智慧城市周？",
    },
    a: {
      en: "A major annual event organized by MDES and depa. Smart City Week 2020 (October 16-22) was the first hybrid event, themed 'REAL Solutions for REAL People in the REAL Smart Cities.' It featured live webinars, international testimonies from Japan, UK, and Mastercard, and showcased key projects. It serves as the flagship platform for domestic and international smart city networking.",
      th: "งานประจำปีสำคัญจัดโดยกระทรวงดิจิทัลฯ และ depa Smart City Week 2020 (16-22 ตุลาคม) เป็นงานไฮบริดครั้งแรก ธีม 'REAL Solutions for REAL People in the REAL Smart Cities' มีเว็บบินาร์ คำรับรองจากญี่ปุ่น สหราชอาณาจักร Mastercard และโชว์โครงการสำคัญ ถือเป็นเวทีหลักสำหรับการสร้างเครือข่ายเมืองอัจฉริยะทั้งในและต่างประเทศ",
      zh: "由数字经济与社会部和depa组织的重要年度活动。2020年智慧城市周（10月16-22日）是首次混合活动，主题为'真正的智慧城市为真正的人提供真正的解决方案'。展示了来自日本、英国和万事达卡的国际证言和关键项目，是国内外智慧城市网络交流的旗舰平台。",
    },
  },
  // ─── About SCITI ───
  {
    category: "About SCITI",
    q: {
      en: "What does SCITI stand for?",
      th: "SCITI ย่อมาจากอะไร?",
      zh: "SCITI代表什么？",
    },
    a: {
      en: "SCITI stands for Smart City Thailand Index — pronounced 'City'. It is an independent assessment tool measuring how well Thai smart cities actually perform across 7 pillars (Livability, Economy, Safety, Wellbeing, Environment, Hospitality, Digital), scored 0-100. Unlike depa's certification, which mainly evaluates plans and readiness, SCITI uses a two-layer method: research assigns pillar scores from public indicators, evidence items, and field verification; deterministic math then produces the composite score, tier, and confidence label.",
      th: "SCITI ย่อมาจาก Smart City Thailand Index — อ่านว่า 'ซิตี้' เป็นเครื่องมือประเมินอิสระวัดผลเมืองอัจฉริยะไทยจริงๆ ใน 7 เสาหลัก คะแนน 0-100 ต่างจากการรับรองของ depa ที่เน้นแผนและความพร้อม SCITI ใช้วิธีสองชั้น: ชั้นวิจัยกำหนดคะแนนเสาหลักจากตัวชี้วัดสาธารณะ หลักฐาน และการยืนยันภาคสนาม จากนั้นคณิตศาสตร์แบบกำหนดแน่นอนจะสร้างคะแนนรวม ระดับ และฉลากความเชื่อมั่น",
      zh: "SCITI 代表泰国智慧城市指数，读作“City”。它是一个独立评估工具，用 7 个支柱（宜居、经济、安全、福祉、环境、人文、数字）衡量泰国智慧城市的真实表现，分数范围为 0-100。与主要评估规划与准备度的 depa 认证不同，SCITI 采用双层方法：研究层依据公共指标、证据项和实地核验给出支柱分，随后由确定性数学层生成综合分、层级和置信标签。",
    },
  },
  {
    category: "About SCITI",
    q: {
      en: "Who created the SCITI index?",
      th: "ใครเป็นผู้สร้างดัชนี SCITI?",
      zh: "谁创建了SCITI指数？",
    },
    a: {
      en: "SCITI was developed by Dr. Non A., Senior Expert at depa's Smart City Promotion Department, using the SLIC (Smart Liveable Cities Index) methodology. This release draws on the team's published smart-city work, public source institutions, and documented field research. The current method code is SCITI-2026-METH, version 2026.04.",
      th: "SCITI พัฒนาโดย ดร.ณณ ผู้เชี่ยวชาญอาวุโส ฝ่ายส่งเสริมเมืองอัจฉริยะ depa โดยใช้ระเบียบวิธี SLIC (Smart Liveable Cities Index) ฉบับนี้อ้างอิงงานด้านเมืองอัจฉริยะที่ทีมเผยแพร่ สถาบันข้อมูลสาธารณะ และงานวิจัยภาคสนามที่มีการบันทึกไว้ รหัสวิธีปัจจุบันคือ SCITI-2026-METH เวอร์ชัน 2026.04",
      zh: "SCITI 由 depa 智慧城市推广部门高级专家 Non A. 博士开发，采用 SLIC（智慧宜居城市指数）方法。本版本基于团队已发表的智慧城市工作、公共来源机构和有记录的实地研究。当前方法代码为 SCITI-2026-METH，版本 2026.04。",
    },
  },
  // ─── Using SCITI ───
  {
    category: "Using SCITI",
    q: {
      en: "How should I read Alpha, Beta, and Gamma?",
      th: "ควรอ่าน Alpha, Beta และ Gamma อย่างไร?",
      zh: "应该如何理解 Alpha、Beta 和 Gamma？",
    },
    a: {
      en: "Read them as delivery tiers, not prestige labels. Alpha means the city has stronger evidence of real operation. Beta means the picture is mixed: some parts work, some still need proof or continuity. Gamma usually means the city is still mostly planned, lightly evidenced, or not yet producing enough public outcomes. A Gamma city is not a failure; it is a signal that the next work should be specific.",
      th: "ให้อ่านเป็นระดับการส่งมอบ ไม่ใช่ตราศักดิ์ศรี Alpha หมายถึงมีหลักฐานการทำงานจริงค่อนข้างชัด Beta คือภาพผสม: บางส่วนเดินแล้ว บางส่วนยังต้องพิสูจน์หรือทำให้ต่อเนื่อง Gamma มักหมายถึงยังเป็นแผนเป็นหลัก หลักฐานยังเบา หรือผลลัพธ์สาธารณะยังไม่พอ เมือง Gamma ไม่ใช่ความล้มเหลว แต่เป็นสัญญาณว่าขั้นต่อไปต้องชัดเจนขึ้น",
      zh: "它们是交付层级，不是荣誉标签。Alpha 表示城市有较强的实际运行证据。Beta 表示情况混合：有些部分已经运作，有些仍需证明或保持连续性。Gamma 通常表示项目仍以规划为主、证据较弱，或尚未产生足够公开成果。Gamma 不是失败，而是在提醒下一步工作需要更具体。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "Why show seven pillar bars instead of only one score?",
      th: "ทำไมต้องแสดงแถบ 7 เสาหลัก แทนที่จะโชว์แค่คะแนนเดียว?",
      zh: "为什么展示七个支柱条，而不是只显示一个总分？",
    },
    a: {
      en: "A single score is useful for sorting, but it hides the story. The seven bars show the shape of the city: a place can be strong on safety and weak on economy, or digitally advanced but not yet livable. The composite still follows the fixed weights - Livability 25%, Economy 20%, Safety 15%, Wellbeing 15%, Environment 10%, Hospitality 10%, Digital 5% - but the bars keep the trade-offs visible.",
      th: "คะแนนเดียวช่วยจัดอันดับได้ แต่ซ่อนเรื่องสำคัญ แถบทั้ง 7 ทำให้เห็นรูปร่างของเมือง: บางเมืองเด่นด้านความปลอดภัยแต่เศรษฐกิจยังอ่อน หรือดิจิทัลดีแต่ความน่าอยู่ยังไม่ถึง คะแนนรวมยังคำนวณตามน้ำหนักคงที่ - ความน่าอยู่ 25%, เศรษฐกิจ 20%, ความปลอดภัย 15%, คุณภาพชีวิต 15%, สิ่งแวดล้อม 10%, อัธยาศัย 10%, ดิจิทัล 5% - แต่แถบช่วยให้เห็น trade-off ทันที",
      zh: "单一分数便于排序，但会掩盖真正的结构。七个柱条显示城市的形状：一座城市可能安全强、经济弱，也可能数字化先进但宜居性不足。综合分仍按固定权重计算 - 宜居 25%、经济 20%、安全 15%、福祉 15%、环境 10%、人文 10%、数字 5% - 但柱条让取舍一眼可见。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "What should a mayor do after seeing a low score?",
      th: "นายกเมืองควรทำอย่างไรเมื่อเห็นคะแนนต่ำ?",
      zh: "市长看到低分后应该怎么做？",
    },
    a: {
      en: "Start with the weakest pillar and the weakest evidence trail. A low score is most useful when it becomes a workplan: update the public data, keep the CDP online, publish service outcomes, and ask residents whether the project solved the problem it promised to solve. The right response is not a press release. It is a sharper delivery loop.",
      th: "เริ่มจากเสาที่อ่อนที่สุดและร่องรอยหลักฐานที่อ่อนที่สุด คะแนนต่ำมีประโยชน์ที่สุดเมื่อแปลงเป็นแผนงาน: อัปเดตข้อมูลสาธารณะ รักษา CDP ให้ใช้งานได้ เผยแพร่ผลลัพธ์บริการ และถามประชาชนว่าโครงการแก้ปัญหาที่สัญญาไว้จริงหรือไม่ คำตอบที่ดีไม่ใช่ข่าวประชาสัมพันธ์ แต่คือวงจรส่งมอบที่คมขึ้น",
      zh: "先看最弱的支柱和最弱的证据链。低分最有价值的时候，是它变成工作计划：更新公开数据、保持 CDP 在线、发布服务成效，并询问居民项目是否真正解决了承诺的问题。正确回应不是新闻稿，而是更清晰的交付闭环。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "Can residents or cities challenge the data?",
      th: "ประชาชนหรือเมืองสามารถทักท้วงข้อมูลได้ไหม?",
      zh: "居民或城市可以质疑数据吗？",
    },
    a: {
      en: "Yes. Corrections are welcome when they come with evidence: a public dataset, official document, working platform link, field photo, operating report, or recent source that can be checked by another person. The goal is not to win an argument. The goal is to make the index truer.",
      th: "ได้ เรายินดีรับการแก้ไขเมื่อมีหลักฐานประกอบ: ชุดข้อมูลสาธารณะ เอกสารทางการ ลิงก์แพลตฟอร์มที่ใช้งานได้ ภาพภาคสนาม รายงานการดำเนินงาน หรือแหล่งข้อมูลล่าสุดที่ผู้อื่นตรวจสอบได้ เป้าหมายไม่ใช่การเอาชนะข้อโต้แย้ง แต่คือทำให้ดัชนีจริงขึ้น",
      zh: "可以。只要附有证据，我们欢迎修正：公开数据集、官方文件、可访问的平台链接、现场照片、运行报告，或其他近期且可由他人核验的来源。目标不是赢得争论，而是让指数更接近事实。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "What do Operational, Partial, and Planned mean?",
      th: "Operational, Partial และ Planned หมายถึงอะไร?",
      zh: "Operational、Partial 和 Planned 分别是什么意思？",
    },
    a: {
      en: "They describe delivery reality, separate from the Alpha/Beta/Gamma tier. Operational means the city has visible systems, data, or services in use. Partial means some pieces are working but the chain is incomplete. Planned means the evidence mostly describes intent, design, procurement, or future deployment. This label helps users separate ambition from operation.",
      th: "คำเหล่านี้อธิบายความจริงด้านการส่งมอบ แยกจากระดับ Alpha/Beta/Gamma Operational คือมีระบบ ข้อมูล หรือบริการที่ใช้งานจริงให้เห็น Partial คือบางส่วนทำงานแล้วแต่ห่วงโซ่ยังไม่ครบ Planned คือหลักฐานส่วนใหญ่ยังเป็นเจตนา การออกแบบ การจัดซื้อ หรือการเตรียมใช้งานในอนาคต ป้ายนี้ช่วยแยกความทะเยอทะยานออกจากการทำงานจริง",
      zh: "这些词描述交付现实，独立于 Alpha/Beta/Gamma 层级。Operational 表示已有可见系统、数据或服务在运行。Partial 表示部分环节运作，但链条还不完整。Planned 表示证据主要仍是意图、设计、采购或未来部署。这个标签帮助用户区分愿景与运行。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "How often should I expect scores to change?",
      th: "คะแนนควรเปลี่ยนบ่อยแค่ไหน?",
      zh: "分数通常多久会变化一次？",
    },
    a: {
      en: "Scores should change when evidence changes. A city can move up when new public data, operating proof, or resident outcomes become verifiable. It can move down when data becomes stale, platforms go offline, or claims stop matching what people can see. SCITI is not a live popularity poll; it is a release-based evidence system.",
      th: "คะแนนควรเปลี่ยนเมื่อหลักฐานเปลี่ยน เมืองขยับขึ้นได้เมื่อมีข้อมูลสาธารณะใหม่ หลักฐานการทำงานจริง หรือผลลัพธ์ต่อประชาชนที่ตรวจสอบได้ และขยับลงได้เมื่อข้อมูลค้าง แพลตฟอร์มล่ม หรือคำกล่าวอ้างไม่ตรงกับสิ่งที่ผู้ใช้เห็น SCITI ไม่ใช่โพลสด แต่เป็นระบบหลักฐานตามรอบเผยแพร่",
      zh: "分数应在证据变化时变化。当新的公开数据、运行证明或居民结果可以核验时，城市可以上升；当数据变旧、平台下线，或声称与可见事实不符时，城市可以下降。SCITI 不是实时人气投票，而是按发布版本运行的证据系统。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "Can investors use SCITI as investment advice?",
      th: "นักลงทุนใช้ SCITI เป็นคำแนะนำการลงทุนได้ไหม?",
      zh: "投资者可以把 SCITI 当作投资建议吗？",
    },
    a: {
      en: "No. SCITI is a public-interest screening tool, not financial advice. It can help investors ask better questions: which cities have credible delivery capacity, transparent data, working partnerships, and a realistic project pipeline? Any investment decision still needs legal, financial, technical, and local due diligence.",
      th: "ไม่ได้ SCITI เป็นเครื่องมือคัดกรองเพื่อประโยชน์สาธารณะ ไม่ใช่คำแนะนำการลงทุน แต่มันช่วยให้นักลงทุนถามคำถามที่ดีขึ้นได้: เมืองไหนมีศักยภาพส่งมอบที่น่าเชื่อถือ ข้อมูลโปร่งใส หุ้นส่วนที่ทำงานจริง และ pipeline โครงการที่สมจริง? การลงทุนยังต้องตรวจสอบด้านกฎหมาย การเงิน เทคนิค และบริบทท้องถิ่นเสมอ",
      zh: "不可以。SCITI 是公共利益导向的筛查工具，不是投资建议。它可以帮助投资者提出更好的问题：哪些城市具备可信的交付能力、透明数据、有效伙伴关系和现实的项目管线？任何投资决定仍需进行法律、财务、技术和地方尽调。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "Why are provinces, municipalities, districts, and special projects shown together?",
      th: "ทำไมจังหวัด เทศบาล เขต และโครงการเฉพาะถึงอยู่ด้วยกัน?",
      zh: "为什么府、市政、区和专项项目会放在一起展示？",
    },
    a: {
      en: "Because Thailand's smart city pipeline is not one administrative shape. Some entries are municipalities, some are provincial programs, some are districts, and some are development zones. SCITI tracks the named smart city boundary or proposal, then labels the city league so users can compare with context instead of pretending every entry is the same kind of place.",
      th: "เพราะ pipeline เมืองอัจฉริยะไทยไม่ได้มีรูปทรงการปกครองแบบเดียว บางรายการเป็นเทศบาล บางรายการเป็นโครงการระดับจังหวัด บางรายการเป็นเขต และบางรายการเป็นเขตพัฒนา SCITI ติดตามขอบเขตหรือข้อเสนอเมืองอัจฉริยะตามชื่อที่ใช้จริง แล้วใส่ league ของเมืองเพื่อให้ผู้ใช้เปรียบเทียบพร้อมบริบท ไม่ใช่ทำเหมือนทุกแห่งเป็นหน่วยเดียวกัน",
      zh: "因为泰国智慧城市项目并不只有一种行政形态。有些是市政，有些是府级计划，有些是城区，有些是开发区。SCITI 追踪被正式命名的智慧城市边界或提案，并标注城市类型，让用户在语境中比较，而不是假装所有条目都是同一种地方。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "What is the fastest way to compare two cities?",
      th: "วิธีเร็วที่สุดในการเทียบสองเมืองคืออะไร?",
      zh: "比较两座城市最快的方法是什么？",
    },
    a: {
      en: "Use Compare mode from the Rankings page, or open the Compare page directly. Start with the seven pillar bars, then check tier, data confidence, delivery reality, and the evidence trail. If one city has a higher composite but weaker data confidence, treat that as a question to investigate, not as a final answer.",
      th: "ใช้โหมดเปรียบเทียบในหน้าอันดับ หรือเปิดหน้า Compare โดยตรง เริ่มจากแถบ 7 เสาหลัก แล้วดูระดับ ความเชื่อมั่นข้อมูล ความจริงด้านการส่งมอบ และร่องรอยหลักฐาน ถ้าเมืองหนึ่งคะแนนรวมสูงกว่าแต่ความเชื่อมั่นข้อมูลอ่อนกว่า ให้อ่านเป็นคำถามที่ต้องตรวจต่อ ไม่ใช่คำตอบสุดท้าย",
      zh: "可以在排名页使用对比模式，或直接打开 Compare 页面。先看七个支柱条，再看层级、数据置信度、交付现实和证据链。如果一座城市综合分更高但数据置信度更弱，应把它视为需要继续核查的问题，而不是最终结论。",
    },
  },
  {
    category: "Using SCITI",
    q: {
      en: "Why does a famous city not always rank first?",
      th: "ทำไมเมืองดังถึงไม่ได้อันดับหนึ่งเสมอไป?",
      zh: "为什么知名城市不一定排第一？",
    },
    a: {
      en: "Because fame is not the same as performance. A famous destination may have strong hospitality and economy scores but weaker safety, livability, environmental, or data-confidence signals. A smaller city can rank higher when it solves a concrete local problem and proves the result. That is the point of the index: reward working systems, not brand recognition.",
      th: "เพราะชื่อเสียงไม่เท่ากับผลการทำงาน เมืองปลายทางชื่อดังอาจเด่นด้านอัธยาศัยและเศรษฐกิจ แต่สัญญาณด้านความปลอดภัย ความน่าอยู่ สิ่งแวดล้อม หรือความเชื่อมั่นข้อมูลอาจอ่อนกว่า เมืองเล็กสามารถขึ้นสูงกว่าได้ถ้าแก้ปัญหาท้องถิ่นที่ชัดและพิสูจน์ผลลัพธ์ได้ นี่คือหัวใจของดัชนี: ให้รางวัลกับระบบที่ทำงานจริง ไม่ใช่การจดจำแบรนด์",
      zh: "因为知名度不等于表现。知名目的地可能在人文和经济上很强，但在安全、宜居、环境或数据置信度上较弱。较小城市如果解决了具体地方问题并能证明结果，也可以排得更高。这正是指数的意义：奖励真正运行的系统，而不是品牌知名度。",
    },
  },
  // ─── Smart City is a Process ───
  {
    category: "Smart City is a Process",
    q: {
      en: "Why is a smart city described as a process, not a result?",
      th: "ทำไมเมืองอัจฉริยะจึงถูกอธิบายว่าเป็นกระบวนการ ไม่ใช่ผลลัพธ์?",
      zh: "为什么说智慧城市是一个过程而不是结果？",
    },
    a: {
      en: "The phrase comes directly from Thailand's foundational smart city literature, authored in part by depa's own senior experts. The argument is that 'smart' refers to the ability to comprehend, adapt, and transform — qualities that belong to living systems, not finished products. A city that has installed sensors and declared itself smart, but stops learning from the data, has confused the hardware with the habit. The Three Concepts that underpin Thailand's framework make this concrete: citizens at the center (meaning the city continuously listens), PPPP partnership (meaning the collaboration never stops), and simultaneous physical and digital development (meaning the work is never done, because both layers keep evolving). A city reaches smart city status not by ticking boxes but by becoming the kind of organisation that keeps asking what its residents actually need.",
      th: "วลีนี้มาจากเอกสารพื้นฐานด้านเมืองอัจฉริยะของไทย ซึ่งเขียนขึ้นบางส่วนโดยผู้เชี่ยวชาญอาวุโสของ depa เอง ข้อโต้แย้งคือ 'อัจฉริยะ' หมายถึงความสามารถในการเข้าใจ ปรับตัว และเปลี่ยนแปลง คุณสมบัติที่เป็นของระบบที่มีชีวิต ไม่ใช่ผลิตภัณฑ์สำเร็จรูป เมืองที่ติดตั้งเซนเซอร์แล้วประกาศตัวเองว่าอัจฉริยะแต่หยุดเรียนรู้จากข้อมูล กำลังสับสนระหว่างฮาร์ดแวร์กับนิสัย สามแนวคิดที่รองรับกรอบของไทยทำให้สิ่งนี้เป็นรูปธรรม: ประชาชนอยู่ตรงกลาง (หมายความว่าเมืองรับฟังอย่างต่อเนื่อง) หุ้นส่วน PPPP (หมายความว่าความร่วมมือไม่เคยหยุด) และการพัฒนากายภาพและดิจิทัลพร้อมกัน (หมายความว่างานไม่เคยเสร็จ เพราะทั้งสองชั้นยังคงพัฒนา)",
      zh: "这句话直接来自泰国智慧城市基础文献，部分由depa自身的高级专家撰写。论点是'智慧'指的是理解、适应和转变的能力——这些品质属于活的系统，而非完成品。一座安装了传感器并宣称自己智慧、但停止从数据中学习的城市，混淆了硬件与习惯。支撑泰国框架的三个概念使这一点具体化：市民在中心（意味着城市持续倾听）、PPPP伙伴关系（意味着合作从不停止）、物理和数字同步发展（意味着工作永不完成，因为两个层次都在持续演进）。",
    },
  },
  {
    category: "Smart City is a Process",
    q: {
      en: "What are the Three Concepts at the heart of Thailand's smart city framework?",
      th: "สามแนวคิดหลักที่อยู่ในใจกลางกรอบเมืองอัจฉริยะของไทยคืออะไร?",
      zh: "泰国智慧城市框架核心的三个概念是什么？",
    },
    a: {
      en: "First: citizens at the center, technology in the background. The end goal is quality of life, not gadget deployment. A smart city should make life quieter and easier, not demand residents master new platforms to access basic services. Second: People-Public-Private-Partnership — PPPP, not PPP. The extra P is the most important one. Projects designed without residents tend to go unused. Projects designed with residents tend to get maintained. Third: simultaneous development of both physical and digital infrastructure. Connectivity is worthless if the road to the clinic is unpaved, the goods cannot be delivered, or the power grid drops before the sensors can report. These three concepts appear across Thailand's certification criteria, its academic publications, and in the ASEAN regional primer — they are the architecture behind the framework, not just marketing language.",
      th: "แรก: ประชาชนอยู่ตรงกลาง เทคโนโลยีอยู่เบื้องหลัง เป้าหมายสุดท้ายคือคุณภาพชีวิต ไม่ใช่การติดตั้งอุปกรณ์ เมืองอัจฉริยะควรทำให้ชีวิตเงียบสงบและง่ายขึ้น ไม่ใช่บังคับให้ผู้อยู่อาศัยเชี่ยวชาญแพลตฟอร์มใหม่เพื่อเข้าถึงบริการพื้นฐาน ที่สอง: PPPP ไม่ใช่ PPP P ที่เพิ่มขึ้นคือสิ่งสำคัญที่สุด โครงการที่ออกแบบโดยไม่มีผู้อยู่อาศัยมักไม่ได้ใช้งาน โครงการที่ออกแบบร่วมกับผู้อยู่อาศัยมักได้รับการดูแลรักษา ที่สาม: การพัฒนาพร้อมกันทั้งโครงสร้างพื้นฐานกายภาพและดิจิทัล ระบบเน็ตเวิร์กไม่มีค่าถ้าถนนไปคลินิกยังไม่ได้ลาด สินค้าส่งไม่ได้ หรือไฟฟ้าดับก่อนที่เซนเซอร์จะรายงาน",
      zh: "第一：市民在中心，技术在幕后。最终目标是生活质量，而非设备部署。智慧城市应让生活更安静便捷，而不是要求居民掌握新平台才能获得基本服务。第二：PPPP而非PPP。那个额外的P是最重要的。没有居民参与设计的项目往往无人使用；与居民共同设计的项目往往得到维护。第三：物理和数字基础设施同步发展。如果去诊所的路还是泥路、货物无法送达、传感器报告前就停电，连接性毫无价值。这三个概念贯穿泰国的认证标准、学术出版物以及东盟区域入门指南。",
    },
  },
  // ─── What Makes a Good Smart City ───
  {
    category: "What Makes a Good Smart City",
    q: {
      en: "Does a good smart city have to be large and high-tech?",
      th: "เมืองอัจฉริยะที่ดีต้องใหญ่และไฮเทคไหม?",
      zh: "好的智慧城市必须是大城市和高科技吗？",
    },
    a: {
      en: "No, and this is one of the most important correctives in the ASEAN smart city literature. The Smart City Primer published by C asean, depa, and the U.S. Embassy explicitly states that smart cities are not limited to metropolises with high technology — they should refer to cities that are inclusive and supportive of the wellbeing of all inhabitants. Appropriate technology is the operative phrase: not cutting-edge, but fit-for-context. Nakhon Si Thammarat's flood warning system cost a fraction of what Bangkok's digital infrastructure has consumed, yet it has saved lives every monsoon season since 2021. The success metrics that matter are less travel time, worry-free healthcare, and more spare time for residents — not the generation of the chipset running the platform.",
      th: "ไม่ใช่ และนี่คือหนึ่งในการแก้ไขที่สำคัญที่สุดในวรรณกรรมเมืองอัจฉริยะอาเซียน Smart City Primer ที่เผยแพร่โดย C asean, depa และสถานทูตสหรัฐฯ ระบุชัดเจนว่า เมืองอัจฉริยะไม่จำกัดเฉพาะมหานครที่มีเทคโนโลยีสูง แต่ควรหมายถึงเมืองที่ครอบคลุมและสนับสนุนความเป็นอยู่ที่ดีของผู้อยู่อาศัยทุกคน เทคโนโลยีที่เหมาะสมคือวลีสำคัญ: ไม่ใช่เทคโนโลยีล้ำสุด แต่เหมาะสมกับบริบท ตัวชี้วัดความสำเร็จที่สำคัญคือเวลาเดินทางที่ลดลง การดูแลสุขภาพที่ไร้กังวล และเวลาว่างที่มากขึ้นสำหรับผู้อยู่อาศัย ไม่ใช่รุ่นของชิปเซ็ตที่ใช้งานแพลตฟอร์ม",
      zh: "不，这是东盟智慧城市文献中最重要的纠偏之一。由C asean、depa和美国大使馆出版的《智慧城市入门指南》明确指出，智慧城市不限于拥有高技术的大都市——它们应指对所有居民都具有包容性并支持其福祉的城市。适当技术是关键词：不是最尖端的，而是适合语境的。真正重要的成功指标是减少出行时间、无忧的医疗保健以及更多的闲暇时间，而不是运行平台的芯片组代数。",
    },
  },
  {
    category: "What Makes a Good Smart City",
    q: {
      en: "What do the 4Ps mean for a smart city, and what does a real-world example look like?",
      th: "4P มีความหมายอย่างไรสำหรับเมืองอัจฉริยะ และตัวอย่างจริงในโลกมีลักษณะอย่างไร?",
      zh: "4P对智慧城市意味着什么？现实世界的例子是什么样的？",
    },
    a: {
      en: "The 4Ps — People, Public sector, Private sector, Partnership — describe the governance model that the ASEAN Smart City Primer identifies as characteristic of successful smart cities. One Bangkok, a citizen-centric mixed-use development in Bangkok's CBD, is often cited as the regional example: a single site that integrates offices, residences, retail, parks, and public infrastructure, designed from the outset to minimise car dependency and maximise walkable connectivity. Smart City Iskandar in Malaysia demonstrates the data-powered dimension: city management decisions are driven by a live data platform integrating transport, utilities, and safety feeds, allowing administrators to respond to problems in near-real time rather than after the fact. What both share is the same structural logic — people's needs defined the brief, public-private investment executed it, and data keeps it accountable.",
      th: "4P ได้แก่ ประชาชน ภาครัฐ ภาคเอกชน และหุ้นส่วน อธิบายรูปแบบการกำกับดูแลที่ Smart City Primer อาเซียนระบุว่าเป็นลักษณะของเมืองอัจฉริยะที่ประสบความสำเร็จ One Bangkok โครงการพัฒนาแบบผสมผสานที่เน้นประชาชนในย่าน CBD ของกรุงเทพฯ มักถูกอ้างถึงว่าเป็นตัวอย่างระดับภูมิภาค: สถานที่เดียวที่บูรณาการสำนักงาน ที่พักอาศัย ร้านค้า สวนสาธารณะ และโครงสร้างพื้นฐานสาธารณะ ออกแบบตั้งแต่ต้นเพื่อลดการพึ่งพารถยนต์และเพิ่มการเชื่อมต่อเดินเท้า Smart City Iskandar ในมาเลเซียแสดงให้เห็นมิติที่ขับเคลื่อนด้วยข้อมูล สิ่งที่ทั้งสองมีร่วมกันคือตรรกะเชิงโครงสร้างเดียวกัน ความต้องการของประชาชนเป็นตัวกำหนดโจทย์ การลงทุนรัฐ-เอกชนเป็นผู้ดำเนินการ และข้อมูลเป็นตัวรักษาความรับผิดชอบ",
      zh: "4P——人民、公共部门、私营部门、伙伴关系——描述了东盟智慧城市入门指南所认定的成功智慧城市的治理模式。曼谷CBD的One Bangkok综合开发项目是常被引用的区域案例：单一场地整合办公、住宅、零售、公园和公共基础设施，从一开始就设计为减少汽车依赖、最大化步行连通性。马来西亚伊斯干达智慧城市展示了数据驱动维度：整合交通、公用事业和安全数据的实时平台驱动城市管理决策。两者共同的结构逻辑是：人的需求定义了任务书，公私投资执行了它，数据保持了问责制。",
    },
  },
  // ─── ASEAN Context ───
  {
    category: "ASEAN Context",
    q: {
      en: "What is the ASEAN Smart Cities Network and how does it work?",
      th: "ASEAN Smart Cities Network คืออะไรและทำงานอย่างไร?",
      zh: "东盟智慧城市网络是什么，它如何运作？",
    },
    a: {
      en: "The ASEAN Smart Cities Network (ASCN) was established in 2018 as a collaborative platform for all ten ASEAN member states to share smart city best practices, pilot projects, and private sector partnerships. Each ASEAN country nominates up to three cities, and the network meets regularly at the ASEAN Smart Cities Summit. Cambodia chaired the network in 2022. Thailand's original 2018 nominees were Bangkok, Phuket, and Chonburi; Chiang Mai, Khon Kaen, and Rayong joined later, bringing the network to 38 member cities by 2026. The ASCN connects cities not only to each other but to a wide range of international partners: Japan provides funding and technical assistance through the ASEAN-Japan Smart Cities Network; Australia implements the ASUS project via UN-Habitat; the UK runs the Global Future Cities Programme; and Mastercard contributes through the City Possible initiative. The network is deliberately practical — it prioritises pilot projects and knowledge exchange over declarations, because the gap between smart city policy and smart city reality is where the real work happens.",
      th: "ASEAN Smart Cities Network (ASCN) ก่อตั้งในปี 2018 เป็นแพลตฟอร์มความร่วมมือสำหรับประเทศสมาชิกอาเซียนทั้ง 10 ประเทศเพื่อแลกเปลี่ยนแนวปฏิบัติที่ดี โครงการนำร่อง และหุ้นส่วนภาคเอกชนด้านเมืองอัจฉริยะ แต่ละประเทศอาเซียนสามารถเสนอชื่อเมืองได้สูงสุด 3 เมือง กัมพูชาเป็นประธานเครือข่ายในปี 2022 เมืองที่ไทยเสนอชื่อในปี 2018 ได้แก่ กรุงเทพฯ ภูเก็ต และชลบุรี ต่อมาเชียงใหม่ ขอนแก่น และระยองเข้าร่วมภายหลัง ทำให้เครือข่ายมีสมาชิก 38 เมืองภายในปี 2026 ASCN เชื่อมต่อเมืองไม่เพียงแต่กันเองแต่ยังกับพันธมิตรระหว่างประเทศที่หลากหลาย เครือข่ายนี้ให้ความสำคัญกับโครงการนำร่องและการแลกเปลี่ยนความรู้มากกว่าการออกปฏิญญา เพราะช่องว่างระหว่างนโยบายเมืองอัจฉริยะและความเป็นจริงคือที่ที่งานจริงเกิดขึ้น",
      zh: "东盟智慧城市网络(ASCN)于2018年建立，作为所有十个东盟成员国分享智慧城市最佳实践、试点项目和私营部门伙伴关系的协作平台。每个东盟国家最多提名三个城市。柬埔寨于2022年担任网络主席。泰国2018年最初提名的城市是曼谷、普吉和春武里；清迈、孔敬和罗勇随后加入，使该网络到2026年拥有38个成员城市。ASCN不仅将城市彼此连接，还与各类国际合作伙伴相连：日本通过东盟-日本智慧城市网络提供资金和技术援助；澳大利亚通过联合国人居署实施ASUS项目；英国运营全球未来城市计划；万事达卡通过City Possible倡议贡献力量。",
    },
  },
  {
    category: "ASEAN Context",
    q: {
      en: "What innovations did YSEALI fellows develop for Southeast Asian smart cities?",
      th: "นักวิจัย YSEALI พัฒนานวัตกรรมอะไรบ้างสำหรับเมืองอัจฉริยะในเอเชียตะวันออกเฉียงใต้?",
      zh: "YSEALI学者为东南亚智慧城市开发了哪些创新？",
    },
    a: {
      en: "The Young Southeast Asian Leaders Initiative (YSEALI) Smart City Workshop in 2021 brought together emerging urban innovators from across the region and produced three notable projects. Wasterant addressed waste management by creating a platform that connects households with waste collectors and recyclers, making segregation and disposal more convenient — a practical application of data-matching to an infrastructure gap. Zappy tackled first- and last-mile mobility by connecting commuters to micro-transit options in areas underserved by formal public transport. E-Wise focused on digital literacy for elderly residents, recognising that smart city services are worthless to the people who need them most if those people cannot access them. The thread connecting all three is the same: they identified a specific group being left behind by existing systems and used relatively simple technology to close the gap. None required the construction of new physical infrastructure.",
      th: "YSEALI Smart City Workshop ปี 2021 รวบรวมนักนวัตกรรมเมืองรุ่นใหม่จากทั่วภูมิภาคและสร้างสามโครงการที่น่าสนใจ Wasterant แก้ปัญหาการจัดการขยะด้วยแพลตฟอร์มที่เชื่อมต่อครัวเรือนกับผู้เก็บขยะและผู้รีไซเคิล ทำให้การแยกและกำจัดขยะสะดวกขึ้น Zappy แก้ปัญหาการเดินทางระยะแรกและสุดท้ายโดยเชื่อมผู้โดยสารกับตัวเลือกการขนส่งขนาดเล็กในพื้นที่ที่ขนส่งสาธารณะไม่เพียงพอ E-Wise มุ่งเน้นการรู้ดิจิทัลสำหรับผู้สูงอายุ เพราะบริการเมืองอัจฉริยะไม่มีค่าสำหรับคนที่ต้องการมากที่สุดหากพวกเขาเข้าถึงไม่ได้ สิ่งที่เชื่อมทั้งสามคือเหมือนกัน: พวกเขาระบุกลุ่มเฉพาะที่ถูกระบบปัจจุบันทิ้งไว้เบื้องหลังและใช้เทคโนโลยีค่อนข้างเรียบง่ายเพื่อปิดช่องว่าง",
      zh: "2021年青年东南亚领袖倡议(YSEALI)智慧城市研讨会汇聚了来自全区域的新兴城市创新者，产生了三个值得关注的项目。Wasterant通过创建连接家庭与垃圾收集者和回收者的平台解决废物管理问题，使分类和处置更加便利。Zappy解决首末一英里出行问题，在正式公共交通服务不足的地区连接通勤者与小型交通选择。E-Wise专注于老年居民的数字素养，认识到如果最需要帮助的人无法访问，智慧城市服务就毫无价值。连接这三者的共同线索：他们都识别了被现有系统抛在身后的特定群体，并使用相对简单的技术来弥合差距。",
    },
  },
  // ─── Design Thinking ───
  {
    category: "Design Thinking",
    q: {
      en: "How does design thinking apply to building a smart city?",
      th: "Design Thinking ประยุกต์ใช้กับการสร้างเมืองอัจฉริยะอย่างไร?",
      zh: "设计思维如何应用于建设智慧城市？",
    },
    a: {
      en: "The ASEAN Smart City Primer identifies Design Thinking as the core methodology for smart city development — not because it is a management fad, but because it is structurally the opposite of the top-down failure mode that has sunk many smart city projects. The five-step process runs as follows. Empathize: go into the city, talk to residents, observe problems firsthand. Do not start from a technology product looking for a use case. Define: synthesise what you heard into a problem statement that has a specific human being at its center. Ideate: generate multiple solutions — not just one, and not just the ones the technology vendors propose. Prototype: build the smallest possible version of the best idea and put it in front of real users quickly. Test: observe what actually happens, revise, and repeat. The Thailand certification criteria for identifying a city's vision and goals 'with residents' is the Empathize step made mandatory. The failure to iterate after launch — the CDP that goes offline, the app nobody uses — is what happens when cities skip Prototype and Test.",
      th: "Smart City Primer อาเซียนระบุ Design Thinking เป็นวิธีการหลักสำหรับการพัฒนาเมืองอัจฉริยะ ไม่ใช่เพราะเป็นแฟชั่นการจัดการ แต่เพราะโครงสร้างของมันตรงข้ามกับรูปแบบความล้มเหลวจากบนลงล่างที่ทำให้โครงการเมืองอัจฉริยะหลายโครงการล่มไป กระบวนการ 5 ขั้นตอนดำเนินดังนี้: เข้าใจ (Empathize): ลงพื้นที่ พูดคุยกับผู้อยู่อาศัย สังเกตปัญหาโดยตรง กำหนด (Define): สังเคราะห์สิ่งที่ได้ยินเป็นคำแถลงปัญหาที่มีมนุษย์เฉพาะเจาะจงเป็นศูนย์กลาง คิดสร้างสรรค์ (Ideate): สร้างวิธีแก้ปัญหาหลายทาง ต้นแบบ (Prototype): สร้างเวอร์ชันเล็กที่สุดที่เป็นไปได้ ทดสอบ (Test): สังเกตสิ่งที่เกิดขึ้นจริง ปรับปรุง และทำซ้ำ",
      zh: "东盟智慧城市入门指南将设计思维确定为智慧城市发展的核心方法论——不是因为它是管理时尚，而是因为它在结构上与导致许多智慧城市项目沉没的自上而下失败模式截然相反。五步流程如下。共情：进入城市，与居民交谈，亲眼观察问题。不要从寻找用例的技术产品出发。定义：将你听到的内容综合成一个以特定人为中心的问题陈述。构思：生成多种解决方案。原型：快速制作最佳想法的最小版本并展示给真实用户。测试：观察实际发生了什么，修改并重复。泰国认证标准中'与居民'共同确定城市愿景和目标，就是强制化了共情步骤。",
    },
  },
  // ─── Smart or Not Smart ───
  {
    category: "Smart or Not Smart",
    q: {
      en: "What are the warning signs that a city labelled 'smart' is not actually smart?",
      th: "สัญญาณเตือนที่บ่งชี้ว่าเมืองที่ถูกเรียกว่า 'อัจฉริยะ' ไม่ได้อัจฉริยะจริงๆ มีอะไรบ้าง?",
      zh: "一个被称为'智慧'的城市实际上并不智慧的警示信号有哪些？",
    },
    a: {
      en: "Three warning signs are consistent across the regional literature. The first is phone addiction theater: if using the city's smart services requires residents to be hooked on a smartphone for 12 or more hours a day, the technology has become the product rather than the means. Good smart city design should reduce the cognitive load on residents, not add to it. The second is ultra-high-tech spectacle with no resident benefit: autonomous robots in the lobby, holographic displays in the city hall foyer, drone shows at the launch event. If the headline technology creates no measurable improvement in residents' daily lives within two years of deployment, it is marketing, not governance. The third is no citizen participation in design or operation: if residents were not involved in identifying the problems the system was built to solve, and have no ongoing role in evaluating whether it is working, the project is infrastructure for someone else's agenda. The corrective is always to return to the question: does this make residents' lives concretely better? Less travel time, worry-free healthcare, more spare time — these are the right benchmarks.",
      th: "สัญญาณเตือนสามประการที่สอดคล้องกันในวรรณกรรมระดับภูมิภาค อันดับแรกคือการแสดงการติดโทรศัพท์: หากการใช้บริการเมืองอัจฉริยะต้องให้ผู้อยู่อาศัยติดสมาร์ทโฟน 12 ชั่วโมงขึ้นไปต่อวัน เทคโนโลยีได้กลายเป็นผลิตภัณฑ์แทนที่จะเป็นวิธีการ การออกแบบเมืองอัจฉริยะที่ดีควรลดภาระทางความคิดของผู้อยู่อาศัย ไม่ใช่เพิ่ม อันดับสองคือความเป็นเทคโนโลยีสูงที่ไม่มีประโยชน์ต่อผู้อยู่อาศัย: หุ่นยนต์อัตโนมัติในล็อบบี้ จอโฮโลแกรมในห้องโถงศาลากลาง โชว์โดรนในงานเปิดตัว หากเทคโนโลยีพาดหัวไม่สร้างการปรับปรุงที่วัดได้ในชีวิตประจำวันของผู้อยู่อาศัยภายในสองปีหลังการใช้งาน มันคือการตลาด ไม่ใช่การปกครอง อันดับสามคือไม่มีการมีส่วนร่วมของพลเมืองในการออกแบบหรือการดำเนินงาน",
      zh: "区域文献中有三个一致的警示信号。第一是手机成瘾表演：如果使用城市智慧服务要求居民每天盯着手机12小时或更多，技术就成了产品而非手段。良好的智慧城市设计应减少而非增加居民的认知负担。第二是对居民毫无裨益的超高科技奇观：大厅里的自主机器人、市政厅门廊的全息显示、发布活动的无人机表演。如果头条技术在部署两年内未在居民日常生活中产生可测量的改善，那是营销而非治理。第三是设计或运营中没有市民参与：如果居民没有参与识别系统所要解决的问题，且在评估其是否有效方面没有持续角色，该项目就是服务于他人议程的基础设施。",
    },
  },
  {
    category: "Smart or Not Smart",
    q: {
      en: "What does success actually look like for a smart city resident?",
      th: "ความสำเร็จสำหรับผู้อยู่อาศัยในเมืองอัจฉริยะมีลักษณะอย่างไรในความเป็นจริง?",
      zh: "对智慧城市居民而言，成功究竟是什么样的？",
    },
    a: {
      en: "The ASEAN Smart City Primer offers a deliberately unglamorous answer: less travel time, worry-free healthcare, and more spare time. These three outcomes are what residents actually notice and remember. They do not require residents to interact with any visible technology to achieve them — a smart traffic management system reduces commute time whether or not the commuter knows it exists; a preventive health data platform reduces emergency admissions whether or not the patient ever logs into a portal. The invisibility of good smart city technology is a feature, not a limitation. The LLWP framework — Live, Learn, Work, Play — offers a complementary lens: a successful smart city makes each of those four activities easier and more equitable for all residents, regardless of age, income, or digital literacy. If a smart city scores well on LLWP criteria but only for the top income quartile, it has partially succeeded. If it scores well for everyone, it has actually done the job.",
      th: "Smart City Primer อาเซียนให้คำตอบที่ไม่ค่อยน่าตื่นเต้นโดยตั้งใจ: เวลาเดินทางที่ลดลง การดูแลสุขภาพที่ไร้กังวล และเวลาว่างที่มากขึ้น สามผลลัพธ์เหล่านี้คือสิ่งที่ผู้อยู่อาศัยสังเกตเห็นและจดจำจริงๆ ไม่ต้องการให้ผู้อยู่อาศัยโต้ตอบกับเทคโนโลยีที่มองเห็นได้เพื่อให้บรรลุผล กรอบ LLWP — อยู่อาศัย เรียนรู้ ทำงาน เล่น — เสนอมุมมองเสริม: เมืองอัจฉริยะที่ประสบความสำเร็จทำให้กิจกรรมทั้งสี่อย่างนั้นง่ายขึ้นและเท่าเทียมกันมากขึ้นสำหรับผู้อยู่อาศัยทุกคน โดยไม่คำนึงถึงอายุ รายได้ หรือความรู้ดิจิทัล",
      zh: "东盟智慧城市入门指南给出了一个刻意不华丽的答案：减少出行时间、无忧的医疗保健以及更多的闲暇时间。这三个结果是居民真正注意到和记住的。它们不要求居民与任何可见技术互动——智慧交通管理系统无论通勤者是否知道其存在都能减少通勤时间；预防性健康数据平台无论患者是否登录门户都能减少急诊入院。好的智慧城市技术的隐形性是特性而非局限。LLWP框架——居住、学习、工作、玩耍——提供了补充视角：成功的智慧城市使这四项活动对所有居民都更容易、更公平，无论年龄、收入或数字素养如何。",
    },
  },
  // ─── Official Measurement Standards ───
  {
    category: "Official Measurement Standards",
    q: {
      en: "What specific indicators make a city Smart Environment-certified?",
      th: "ตัวชี้วัดใดที่ทำให้เมืองได้รับการรับรองด้านสิ่งแวดล้อมอัจฉริยะ?",
      zh: "哪些具体指标能使城市获得智慧环境认证？",
    },
    a: {
      en: "depa evaluates Smart Environment across four areas. Green space: cities must provide at least 10 square metres of green space per resident. Wastewater: community wastewater treatment systems must cover more than 50% of households. Climate resilience: cities must have documented disaster and climate adaptation plans. Pollution governance: community-based pollution management networks must be established and operational. All four must be evidenced, not just planned.",
      th: "depa ประเมิน Smart Environment ใน 4 ด้าน พื้นที่สีเขียว: เมืองต้องจัดให้มีพื้นที่สีเขียวอย่างน้อย 10 ตร.ม./คน ระบบน้ำเสีย: ระบบบำบัดน้ำเสียชุมชนต้องครอบคลุมครัวเรือนมากกว่า 50% ความยืดหยุ่นต่อภัยพิบัติ: เมืองต้องมีแผนรับมือภัยพิบัติและการเปลี่ยนแปลงสภาพภูมิอากาศที่เป็นเอกสาร การจัดการมลพิษ: ต้องมีเครือข่ายจัดการมลพิษโดยชุมชนที่จัดตั้งและดำเนินการแล้ว ทั้งสี่ด้านต้องมีหลักฐาน ไม่ใช่แค่แผนงาน",
      zh: "depa从四个领域评估智慧环境。绿地：城市必须为每位居民提供至少10平方米的绿地。污水处理：社区污水处理系统必须覆盖50%以上的家庭。气候韧性：城市必须有经过记录的灾害和气候适应计划。污染治理：必须建立并运营以社区为基础的污染管理网络。四项均需有证据，而非仅有计划。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "What does Smart Governance certification actually require?",
      th: "การรับรอง Smart Governance ต้องการอะไรจริงๆ?",
      zh: "智慧治理认证实际需要什么？",
    },
    a: {
      en: "Four mandatory elements. First, an Open Government Data portal must be live and publicly accessible — not announced, actually running. Second, a single-window one-stop service must be operational for residents to access public services without being bounced between departments. Third, external performance auditors must be engaged to evaluate outcomes, not internal self-assessment alone. Fourth, a participatory budget Action Plan must exist with measurable milestones — resident participation in budget allocation is not a checkbox; the Action Plan must show how feedback was incorporated and how progress is tracked.",
      th: "ต้องมีองค์ประกอบ 4 อย่าง ประการแรก พอร์ทัลข้อมูลเปิดภาครัฐต้องใช้งานได้จริงและเข้าถึงได้สาธารณะ ประการที่สอง บริการเบ็ดเสร็จ ณ จุดเดียวต้องดำเนินการได้จริง ประการที่สาม ต้องมีผู้ตรวจสอบประสิทธิภาพภายนอก ไม่ใช่แค่การประเมินตนเอง ประการที่สี่ ต้องมีแผนปฏิบัติการงบประมาณแบบมีส่วนร่วมพร้อมเป้าหมายที่วัดได้ การมีส่วนร่วมของประชาชนในการจัดสรรงบประมาณไม่ใช่แค่การทำเครื่องหมาย แต่ต้องแสดงให้เห็นว่านำข้อเสนอแนะมาปรับใช้และติดตามความคืบหน้าอย่างไร",
      zh: "四项必要要素。第一，开放政府数据门户必须上线并可公开访问——不是宣布，而是实际运行。第二，一站式单窗口服务必须运营，让居民无需在各部门之间辗转即可获得公共服务。第三，必须聘请外部绩效审计员评估成果，而非仅靠内部自我评估。第四，必须有带可测量里程碑的参与式预算行动计划——居民参与预算分配不是打勾项；行动计划必须说明如何整合反馈以及如何跟踪进展。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "How is Smart Mobility evaluated in Thailand?",
      th: "Smart Mobility ในประเทศไทยถูกประเมินอย่างไร?",
      zh: "泰国如何评估智慧出行？",
    },
    a: {
      en: "Smart Mobility covers six areas. Transit access: public transport must be within 500 metres of every residence. Smart parking: real-time availability information and electronic payment must both be operational. Cashless payments: e-ticket, ETC, and QR code systems must be available across all transit modes. Safety surveillance: CCTV must be installed in all transit vehicles and stations. Emergency preparedness: drills must be conducted at least once per year. Green mobility: walking and cycling infrastructure must exist, and vehicle sharing must reach at least 50 users per 100,000 population.",
      th: "Smart Mobility ครอบคลุม 6 ด้าน การเข้าถึงระบบขนส่ง: ขนส่งสาธารณะต้องอยู่ภายใน 500 ม.จากที่อยู่อาศัยทุกหลัง ที่จอดรถอัจฉริยะ: ต้องมีข้อมูลความพร้อมแบบเรียลไทม์และการชำระเงินอิเล็กทรอนิกส์ การชำระเงินไร้เงินสด: ต้องมีระบบ e-ticket, ETC และ QR code ในขนส่งทุกประเภท ความปลอดภัย: ต้องติดตั้ง CCTV ในยานพาหนะและสถานีขนส่งทุกแห่ง การเตรียมพร้อมรับมือฉุกเฉิน: ต้องซ้อมอย่างน้อย 1 ครั้ง/ปี Green Mobility: ต้องมีโครงสร้างพื้นฐานสำหรับเดินและปั่นจักรยาน และการแชร์ยานพาหนะต้องมีผู้ใช้อย่างน้อย 50 คนต่อประชากร 100,000 คน",
      zh: "智慧出行涵盖六个领域。交通可达性：公共交通必须在每处住宅500米范围内。智慧停车：实时车位信息和电子支付必须均已运营。无现金支付：所有交通方式必须提供电子票、ETC和二维码系统。安全监控：所有交通车辆和站点必须安装监控摄像头。应急准备：每年至少开展一次演练。绿色出行：必须有步行和骑行基础设施，且共享交通每10万人口至少达到50名用户。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "What are the exact Smart Energy thresholds?",
      th: "เกณฑ์ Smart Energy ที่แน่ชัดคืออะไร?",
      zh: "智慧能源的确切阈值是什么？",
    },
    a: {
      en: "Smart Energy has ten specific thresholds. Buildings: at least 75% must meet Specific Energy Consumption (SEC) standards. Renewable energy: must reach at least 50% of the total energy mix. Onsite generation: local power generation must cover at least 70% of local demand. Energy storage: storage capacity must reach at least 30% of locally produced power. GHG reduction long-term: a 40% reduction from Business As Usual is required. GHG reduction near-term: at least 20% within the first five years. Area Energy Management System (AEMS): must cover at least 80% of the city. Smart Meters (AMI): 100% coverage is required — no exceptions. Micro-grid island mode: must sustain operations for at least 24 hours independently. Smart Home and Smart Building: 100% coverage.",
      th: "Smart Energy มี 10 เกณฑ์เฉพาะ อาคาร: อย่างน้อย 75% ต้องผ่านมาตรฐาน SEC พลังงานหมุนเวียน: ต้องถึงอย่างน้อย 50% ของส่วนผสมพลังงานทั้งหมด การผลิตไฟฟ้าในพื้นที่: ต้องครอบคลุมอย่างน้อย 70% ของความต้องการในพื้นที่ การสะสมพลังงาน: ต้องถึงอย่างน้อย 30% ของพลังงานที่ผลิตในพื้นที่ การลด GHG ระยะยาว: ลด 40% จากกรณีฐาน การลด GHG ระยะสั้น: อย่างน้อย 20% ใน 5 ปีแรก AEMS: ต้องครอบคลุมอย่างน้อย 80% ของเมือง มิเตอร์อัจฉริยะ: ครอบคลุม 100% Micro-grid: ต้องทำงานได้อิสระอย่างน้อย 24 ชั่วโมง Smart Home/Building: ครอบคลุม 100%",
      zh: "智慧能源有十项具体阈值。建筑：至少75%必须符合能耗强度(SEC)标准。可再生能源：必须达到总能源结构的至少50%。本地发电：本地发电量必须满足本地需求的至少70%。能源储存：储能容量必须达到本地产电量的至少30%。长期温室气体减排：必须比基准情景减少40%。近期温室气体减排：五年内至少减少20%。区域能源管理系统(AEMS)：必须覆盖城市的至少80%。智能电表(AMI)：必须100%覆盖，无例外。微电网孤岛模式：必须能独立运行至少24小时。智慧家庭和智慧建筑：100%覆盖。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "What counts as Smart Economy evidence?",
      th: "หลักฐาน Smart Economy มีอะไรบ้าง?",
      zh: "什么算作智慧经济的证据？",
    },
    a: {
      en: "Smart Economy is assessed across five areas. Business registration: a one-stop service must be operational so companies can register without visiting multiple offices. Digital infrastructure: Big Data platforms must be in place to support business continuity planning (BCP) for local enterprises. Business ecosystem alignment: the local economy must demonstrate a coherent ecosystem aligned with the city's distinctive strengths and competitive advantages. Innovation infrastructure: an incubation center, a startup-friendly zone, and a test bed for new technology must all be present and active. Digital payments: cashless society adoption must be measurable across local businesses, not just pilot installations.",
      th: "Smart Economy ประเมินใน 5 ด้าน การจดทะเบียนธุรกิจ: บริการเบ็ดเสร็จต้องดำเนินการได้ โครงสร้างพื้นฐานดิจิทัล: ต้องมีแพลตฟอร์ม Big Data เพื่อสนับสนุนการวางแผนความต่อเนื่องทางธุรกิจ (BCP) ระบบนิเวศทางธุรกิจ: เศรษฐกิจท้องถิ่นต้องแสดงให้เห็นระบบนิเวศที่สอดคล้องกับจุดแข็งของเมือง โครงสร้างพื้นฐานนวัตกรรม: ต้องมีศูนย์บ่มเพาะ พื้นที่เอื้อต่อสตาร์ทอัพ และ Test Bed ที่ดำเนินการอยู่ การชำระเงินดิจิทัล: ต้องวัดการยอมรับสังคมไร้เงินสดได้ทั่วธุรกิจท้องถิ่น",
      zh: "智慧经济从五个领域进行评估。企业注册：一站式服务必须运营，使企业无需跑多个窗口即可注册。数字基础设施：必须建立大数据平台，支持本地企业的业务连续性规划(BCP)。商业生态系统对齐：本地经济必须展示与城市独特优势和竞争力相匹配的完整生态系统。创新基础设施：孵化中心、创业友好区和新技术试验场必须均已建立并活跃运营。数字支付：必须可量化地衡量本地企业的无现金社会采用率，而非仅是试点项目。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "What does Smart Living require beyond CCTV?",
      th: "Smart Living ต้องการอะไรมากกว่าแค่ CCTV?",
      zh: "智慧生活除了监控摄像头还需要什么？",
    },
    a: {
      en: "CCTV and lighting are only one part of Smart Living. The framework requires a preventive health data platform that aggregates health indicators before emergencies occur — not just hospital records after the fact. Cities must provide adequate Child Care Centers and Day Care facilities for elderly residents, so families at both ends of the age spectrum have institutional support. Community medical volunteers must be trained and active, extending health reach beyond clinical settings. On safety: an emergency disaster plan must exist, CCTV and lighting must cover public areas, and emergency drills must be conducted at least once per year. The key distinction from a surveillance-only approach is that Smart Living measures health outcomes and social support structures, not just security infrastructure.",
      th: "CCTV และไฟส่องสว่างเป็นเพียงส่วนหนึ่งของ Smart Living กรอบการประเมินต้องการแพลตฟอร์มข้อมูลสุขภาพเชิงป้องกันที่รวบรวมตัวชี้วัดสุขภาพก่อนเกิดเหตุฉุกเฉิน ไม่ใช่แค่บันทึกจากโรงพยาบาลหลังเกิดเหตุ เมืองต้องจัดให้มีศูนย์เด็กเล็กและศูนย์ดูแลผู้สูงอายุที่เพียงพอ อาสาสมัครสาธารณสุขชุมชน (อสม.) ต้องได้รับการฝึกอบรมและปฏิบัติงานอยู่ ด้านความปลอดภัย: ต้องมีแผนรับมือภัยพิบัติ CCTV และไฟส่องสว่างต้องครอบคลุมพื้นที่สาธารณะ และต้องซ้อมอย่างน้อย 1 ครั้ง/ปี จุดสำคัญที่แตกต่างจากแนวทางการเฝ้าระวังอย่างเดียวคือ Smart Living วัดผลลัพธ์ด้านสุขภาพและโครงสร้างสนับสนุนทางสังคม ไม่ใช่แค่โครงสร้างพื้นฐานด้านความปลอดภัย",
      zh: "监控摄像头和照明只是智慧生活的一部分。该框架要求建立预防性健康数据平台，在紧急情况发生之前汇总健康指标——而非仅仅是事后的医院记录。城市必须提供足够的儿童托育中心和老年日间照料设施，使年龄两端的家庭都能获得机构支持。社区健康志愿者必须经过培训并积极活动，将健康服务延伸到临床环境之外。安全方面：必须有紧急灾害计划，监控和照明必须覆盖公共区域，每年至少开展一次演练。与纯监控方式的关键区别在于，智慧生活衡量的是健康结果和社会支持结构，而非仅仅是安全基础设施。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "What is Smart People in the Thai context?",
      th: "Smart People ในบริบทไทยหมายความว่าอะไร?",
      zh: "泰国语境下的智慧人才是什么？",
    },
    a: {
      en: "Smart People addresses human capital development across six areas. Digital literacy programs that reach all population segments, not just youth. Lifelong learning infrastructure that includes formal institutions, community learning centers, and online platforms. STEM labs in schools and community spaces to build applied science and technology skills. Creative hubs that bring together makers, designers, and entrepreneurs for cross-disciplinary work. Diversity and inclusion initiatives that ensure smart city benefits are accessible regardless of gender, income, age, or disability. SME upskilling programs that help small and medium enterprises adopt digital tools and operate in a cashless, data-driven economy. The ASEAN Smart City Primer also references YSEALI-type young leader programs as models for regional human capital development. Smart People is evaluated on reach and measurable improvement, not just programme existence.",
      th: "Smart People ครอบคลุมการพัฒนาทุนมนุษย์ใน 6 ด้าน โปรแกรมความรู้ดิจิทัลที่ครอบคลุมทุกกลุ่มประชากร โครงสร้างพื้นฐานการเรียนรู้ตลอดชีวิต ห้องปฏิบัติการ STEM ในโรงเรียนและชุมชน Creative Hub ที่รวบรวม makers นักออกแบบ และผู้ประกอบการ โครงการความหลากหลายและการรวมเข้า เพื่อให้ประโยชน์เมืองอัจฉริยะเข้าถึงได้โดยไม่คำนึงถึงเพศ รายได้ อายุ หรือความพิการ โปรแกรมพัฒนาทักษะ SME Smart City Primer ของอาเซียนยังอ้างถึงโปรแกรม YSEALI เป็นแบบอย่างการพัฒนาทุนมนุษย์ระดับภูมิภาค Smart People ประเมินจากการเข้าถึงและการปรับปรุงที่วัดได้ ไม่ใช่แค่การมีโปรแกรม",
      zh: "智慧人才涵盖六个领域的人力资本发展。覆盖所有人群（而非仅限青年）的数字素养项目。包含正规机构、社区学习中心和在线平台的终身学习基础设施。学校和社区空间的STEM实验室，以培养应用科学和技术技能。汇聚创客、设计师和企业家进行跨学科工作的创意中心。确保智慧城市福利无论性别、收入、年龄或残障均可获取的多元包容举措。帮助中小企业采用数字工具并在无现金、数据驱动经济中运营的技能提升计划。东盟智慧城市入门指南还将YSEALI类型的青年领袖项目作为区域人力资本发展的参考模式。智慧人才的评估基于覆盖范围和可量化的改善，而非仅项目的存在。",
    },
  },

  // ─── How Thailand Works ───
  // Institutional mechanics that are rarely written down in English. These are
  // the questions foreign delegations, vendors and researchers ask first, and
  // the answers that are hardest to find in any published document.
  {
    category: "How Thailand Works",
    q: {
      en: "Who actually runs a Thai province — the governor or the mayor?",
      th: "ใครบริหารจังหวัดกันแน่ — ผู้ว่าราชการจังหวัด หรือ นายก อบจ.?",
      zh: "泰国的府究竟由谁管理——府尹还是市长？",
    },
    a: {
      en: "Provincial administration and local government share responsibilities, but their powers and budgets differ. Outside Bangkok, governors are appointed; PAO chief executives and councils are elected. Municipalities and other agencies also have their own responsibilities. A meeting with any one office does not secure project funding or permission. Identify the actual budget holder, procuring authority, landowner and regulators. Bangkok has a separate metropolitan administration with an elected governor. Reference: OECD, Enhancing Governance in Thailand (2018), chapter on multi-level governance.",
      th: "ราชการส่วนภูมิภาคและท้องถิ่นมีหน้าที่ร่วมกัน แต่อำนาจและงบประมาณต่างกัน นอกกรุงเทพฯ ผู้ว่าราชการจังหวัดมาจากการแต่งตั้ง นายกและสภา อบจ. มาจากการเลือกตั้ง เทศบาลและหน่วยงานอื่นมีหน้าที่ของตนเอง การพบหน่วยงานใดหน่วยงานหนึ่งไม่ใช่การได้รับงบหรือใบอนุญาต ต้องระบุเจ้าของงบ หน่วยจัดซื้อจัดจ้าง เจ้าของที่ดิน และหน่วยกำกับจริง กรุงเทพฯ มีรูปแบบบริหารมหานครแยกต่างหากและผู้ว่าฯ มาจากการเลือกตั้ง อ้างอิง: OECD, Enhancing Governance in Thailand (2018) บทการบริหารหลายระดับ",
      zh: "府级行政和地方自治共同承担职责，但权限与预算各不相同。曼谷以外的府尹由任命产生，PAO行政首长及议会由选举产生；市政及其他机构也有各自职责。与任何一个机构会面都不等于取得项目资金或许可。请确认实际预算主管、采购机构、土地所有者和监管部门。曼谷实行单独的都市行政制度，府尹由选举产生。参考：OECD《Enhancing Governance in Thailand》（2018）多层级治理章节。",
    },
    source: { label: "OECD (2018): Enhancing Governance in Thailand", url: "https://www.oecd.org/content/dam/oecd/en/publications/reports/2018/05/enhancing-governance-in-thailand_b9685153/8ddfd4c6-en.pdf" },
  },
  {
    category: "How Thailand Works",
    q: {
      en: "Do smart city projects start at the top or the bottom?",
      th: "โครงการเมืองอัจฉริยะเริ่มจากบนลงล่าง หรือล่างขึ้นบน?",
      zh: "智慧城市项目是自上而下还是自下而上启动的？",
    },
    a: {
      en: "Bottom, now — because top-down was tried first and did not work. The original approach was a central master plan that cities were invited to join. It failed for a structural reason: Bangkok cannot know what a specific municipality needs. The centre tends to think in national policy (adopt 5G everywhere), while a small municipality may want wastewater treatment. Both are reasonable; they are not the same problem. The method that replaced it is to start in the city, collect the actual pain points, look for patterns across many cities, and only then write policy that matches what was found. Policy still gets written top-down — but after the evidence, not before it.",
      th: "เริ่มจากล่างขึ้นบนในปัจจุบัน เพราะได้ทดลองแบบบนลงล่างมาก่อนแล้วไม่ได้ผล แนวทางเดิมคือแผนแม่บทจากส่วนกลางแล้วเชิญเมืองต่าง ๆ เข้าร่วม ซึ่งล้มเหลวด้วยเหตุผลเชิงโครงสร้าง คือส่วนกลางไม่มีทางรู้ว่าเทศบาลแต่ละแห่งต้องการอะไรจริง ๆ ส่วนกลางมักคิดเป็นนโยบายระดับชาติ เช่น ให้ใช้ 5G ทั่วประเทศ ขณะที่เทศบาลเล็ก ๆ อาจต้องการระบบบำบัดน้ำเสีย ทั้งสองอย่างสมเหตุสมผล แต่ไม่ใช่ปัญหาเดียวกัน วิธีที่มาแทนคือเริ่มที่เมือง เก็บปัญหาจริง หาแบบแผนร่วมจากหลายเมือง แล้วจึงเขียนนโยบายให้ตรงกับสิ่งที่พบ นโยบายยังเขียนจากบนลงล่างอยู่ แต่เขียนหลังมีหลักฐาน ไม่ใช่ก่อน",
      zh: "现在是自下而上——因为自上而下已经试过且行不通。最初的做法是由中央制定总体规划，再邀请城市加入。它因结构性原因而失败：曼谷无法知道某个具体市镇需要什么。中央倾向于以国家政策思考（全国部署5G），而一个小市镇可能想要的是污水处理。两者都合理，但不是同一个问题。取而代之的方法是从城市入手，收集真实痛点，在众多城市中寻找共性，然后才据此制定政策。政策依然自上而下地制定——但在证据之后，而非之前。",
    },
  },
  {
    category: "How Thailand Works",
    q: {
      en: "Why does depa not have data on every project it supports?",
      th: "ทำไม depa จึงไม่มีข้อมูลของทุกโครงการที่สนับสนุน?",
      zh: "为什么 depa 没有其支持的每个项目的数据？",
    },
    a: {
      en: "Arithmetic, and incentives. depa is an agency of roughly 200 people. Thailand has around 7,000 local administrative organisations and some 70,000 villages. No agency of that size can monitor that surface directly. The second reason is more useful to understand: cities self-report, and self-reporting is biased toward good news. Requests for the underlying data are often agreed to and then not fulfilled — not out of bad faith, but because a municipality's priority is delivering the service, not evidencing it to a national agency. This is precisely the gap SCITI exists to close: an index built from independently checkable sources does not depend on a city volunteering its own numbers.",
      th: "เป็นเรื่องเลขคณิตและแรงจูงใจ depa มีบุคลากรราว 200 คน ขณะที่ไทยมีองค์กรปกครองส่วนท้องถิ่นราว 7,000 แห่ง และหมู่บ้านราว 70,000 แห่ง หน่วยงานขนาดนั้นไม่มีทางติดตามพื้นที่ขนาดนี้ได้โดยตรง เหตุผลที่สองสำคัญกว่า คือเมืองเป็นผู้รายงานตนเอง และการรายงานตนเองย่อมเอนไปทางข่าวดี เมื่อขอข้อมูลดิบมักได้รับคำตอบว่าจะส่งให้ แล้วไม่ได้รับ ไม่ใช่เพราะเจตนาไม่ดี แต่เพราะลำดับความสำคัญของเทศบาลคือการให้บริการ ไม่ใช่การพิสูจน์ผลต่อหน่วยงานระดับชาติ นี่คือช่องว่างที่ SCITI ตั้งขึ้นมาเพื่อปิด ดัชนีที่สร้างจากแหล่งข้อมูลที่ตรวจสอบได้อิสระ ไม่ต้องรอให้เมืองสมัครใจส่งตัวเลขของตนเอง",
      zh: "算术问题，也是激励问题。depa 约有200名员工，而泰国有约7,000个地方行政组织和约70,000个村庄。这种规模的机构无法直接监测如此广阔的面。第二个原因更值得理解：城市自我报告，而自我报告天然偏向好消息。索取原始数据时往往得到应允，随后却不了了之——并非出于恶意，而是因为市镇的优先事项是提供服务，而非向国家机构举证。这正是 SCITI 要弥合的缺口：一个建立在可独立核查来源之上的指数，不依赖城市自愿提交自己的数字。",
    },
  },

  // ─── The A-B-C-D Barriers ───
  {
    category: "The A-B-C-D Barriers",
    q: {
      en: "What actually stops a Thai smart city project from working?",
      th: "อะไรคือสิ่งที่ทำให้โครงการเมืองอัจฉริยะไทยไปไม่ถึงฝั่ง?",
      zh: "究竟是什么阻碍了泰国智慧城市项目的落地？",
    },
    a: {
      en: "Four things, in a usable order: Affordability, Bureaucracy, Capacity, Design. Affordability is that new technology is expensive before economies of scale arrive. Bureaucracy is the approval chain that can consume most of the effort of the people trying to build something. Capacity is that technology without trained users is not neutral — it is actively destructive. Design is that governments tend to instruct citizens to use a system rather than give them a reason to want to. Money is the barrier everyone names first; in practice Capacity and Design kill more projects, because they fail after launch, when the budget has already been spent.",
      th: "สี่อย่าง เรียงตามลำดับที่ใช้งานได้จริง คือ Affordability (ราคา) Bureaucracy (ระบบราชการ) Capacity (ขีดความสามารถ) และ Design (การออกแบบ) ราคา คือเทคโนโลยีใหม่ย่อมแพงก่อนที่การประหยัดต่อขนาดจะมาถึง ระบบราชการ คือสายอนุมัติที่กินเวลาส่วนใหญ่ของคนที่ตั้งใจจะสร้างของจริง ขีดความสามารถ คือเทคโนโลยีที่ไม่มีคนใช้เป็นนั้นไม่ได้เป็นกลาง แต่ทำลายเสียด้วยซ้ำ การออกแบบ คือรัฐมักสั่งให้ประชาชนใช้ระบบ แทนที่จะให้เหตุผลว่าทำไมเขาถึงอยากใช้ เงินคืออุปสรรคที่ทุกคนพูดถึงก่อน แต่ในทางปฏิบัติ ขีดความสามารถและการออกแบบทำให้โครงการตายมากกว่า เพราะมันพังหลังเปิดใช้ ตอนที่งบประมาณถูกใช้ไปหมดแล้ว",
      zh: "四件事，按可操作的顺序排列：可负担性、官僚流程、能力、设计。可负担性指新技术在规模效应到来之前必然昂贵。官僚流程指审批链条会消耗掉真正想做事的人大部分精力。能力指没有受训使用者的技术并非中性——它是具破坏性的。设计指政府倾向于命令市民使用系统，而非给他们一个想用的理由。资金是所有人最先提到的障碍；但实践中，能力与设计扼杀的项目更多，因为它们在上线之后才失效——那时预算已经花完了。",
    },
  },
  {
    category: "The A-B-C-D Barriers",
    q: {
      en: "Affordability: why do cities buy the wrong size of system?",
      th: "ราคา: ทำไมเมืองจึงซื้อระบบผิดขนาด?",
      zh: "可负担性：为什么城市会买错规模的系统？",
    },
    a: {
      en: "Because procurement happens before understanding does. A municipality that does not yet know its own operating capacity will specify against a vendor's catalogue rather than against its own need. Oversized CCTV procurements are the recurring example — systems specified several times larger than the city could staff or use, at several times the necessary cost. The failure is not the price of the technology. It is buying capability the organisation has no capacity to operate, which converts a budget line into a maintenance liability.",
      th: "เพราะการจัดซื้อเกิดขึ้นก่อนความเข้าใจ เทศบาลที่ยังไม่รู้ขีดความสามารถในการปฏิบัติงานของตนเอง จะกำหนดสเปกตามแคตตาล็อกของผู้ขาย แทนที่จะกำหนดตามความต้องการจริง การจัดซื้อกล้องวงจรปิดเกินขนาดคือตัวอย่างที่พบซ้ำ ระบบถูกกำหนดใหญ่กว่าที่เมืองมีคนดูแลหรือใช้งานได้หลายเท่า ด้วยงบหลายเท่าเช่นกัน ความล้มเหลวไม่ได้อยู่ที่ราคาเทคโนโลยี แต่อยู่ที่การซื้อความสามารถที่องค์กรไม่มีกำลังใช้งาน ซึ่งเปลี่ยนรายการงบประมาณให้กลายเป็นภาระค่าบำรุงรักษา",
      zh: "因为采购发生在理解之前。一个尚不了解自身运营能力的市镇，会照着供应商的产品目录写规格，而不是照着自己的需求写。超规格的闭路电视采购是反复出现的例子——系统规模比城市所能配置人力或使用的大出数倍，成本也高出数倍。失败之处不在技术的价格，而在于购买了组织没有能力运营的功能，从而把一笔预算变成了长期的维护负债。",
    },
  },
  {
    category: "The A-B-C-D Barriers",
    q: {
      en: "Bureaucracy: how much approval does one project need?",
      th: "ระบบราชการ: หนึ่งโครงการต้องผ่านการอนุมัติกี่ชั้น?",
      zh: "官僚流程：一个项目需要多少层审批？",
    },
    a: {
      en: "Enough that the approval becomes the project. A single initiative can require sign-off along a chain running from an immediate supervisor up through senior management to ministerial level — in the order of a dozen or more signatures. The measurable cost is where effort goes: capable staff can spend the large majority of their time securing approvals and a small minority doing the work. The honest reading is two-sided. That chain does stop bad projects. It also stops good ones, and it disproportionately deters the people most willing to start something without being told to.",
      th: "มากพอที่การอนุมัติจะกลายเป็นตัวโครงการเสียเอง โครงการเดียวอาจต้องผ่านลายเซ็นตั้งแต่ผู้บังคับบัญชาโดยตรง ขึ้นไปถึงผู้บริหารระดับสูง จนถึงระดับรัฐมนตรี รวมแล้วราวสิบกว่าลายเซ็นขึ้นไป ต้นทุนที่วัดได้คือแรงงานไปอยู่ที่ไหน บุคลากรที่มีความสามารถอาจใช้เวลาส่วนใหญ่ไปกับการไล่ขออนุมัติ และเหลือเวลาส่วนน้อยสำหรับทำงานจริง การอ่านอย่างซื่อตรงมีสองด้าน สายอนุมัตินั้นหยุดโครงการที่ไม่ดีได้จริง แต่ก็หยุดโครงการที่ดีด้วย และบั่นทอนคนที่พร้อมจะเริ่มทำอะไรเองโดยไม่ต้องรอคำสั่งมากที่สุด",
      zh: "多到审批本身变成了项目。一个提案可能需要从直属主管、高层管理一路上报至部级的签字——大致十几个甚至更多。可衡量的代价在于精力的去向：有能力的员工可能把大部分时间用于争取批准，只剩一小部分用于实际工作。诚实的解读有两面。这条链条确实挡住了糟糕的项目，但它同样挡住了好项目，而且对那些最愿意主动发起事情的人打击最大。",
    },
  },
  {
    category: "The A-B-C-D Barriers",
    q: {
      en: "Capacity: what happens when technology arrives without training?",
      th: "ขีดความสามารถ: จะเกิดอะไรขึ้นเมื่อเทคโนโลยีมาถึงโดยไม่มีการอบรม?",
      zh: "能力：当技术到位却没有培训时会发生什么？",
    },
    a: {
      en: "It gets switched off. GPS units were fitted to school buses and kept failing, until the cause turned out to be the drivers themselves disabling them. Nobody had explained what the devices were for, so drivers assumed the purpose was to catch them driving badly — a system that could only cost them, never help them. The devices could in fact have demonstrated the opposite: route quality, punctual pickups, a defensible record of good driving. The lesson generalises. Where the purpose of a system is not explained to the people it monitors, they will assume the worst plausible purpose, and they will be right often enough to keep assuming it.",
      th: "มันจะถูกปิด มีการติดตั้งอุปกรณ์ GPS ในรถรับส่งนักเรียนแล้วเสียซ้ำ ๆ จนพบว่าสาเหตุคือคนขับปิดเอง ไม่มีใครอธิบายว่าอุปกรณ์นี้มีไว้ทำอะไร คนขับจึงสันนิษฐานว่ามีไว้จับผิดเวลาขับไม่ดี เป็นระบบที่มีแต่เสีย ไม่มีได้ ทั้งที่จริงอุปกรณ์เดียวกันสามารถแสดงสิ่งตรงกันข้ามได้ คือคุณภาพการเลือกเส้นทาง การรับส่งตรงเวลา และหลักฐานยืนยันว่าขับดี บทเรียนนี้ใช้ได้ทั่วไป เมื่อไม่อธิบายวัตถุประสงค์ของระบบให้ผู้ถูกติดตามทราบ เขาจะสันนิษฐานวัตถุประสงค์ที่แย่ที่สุดเท่าที่เป็นไปได้ และเขาจะเดาถูกบ่อยพอที่จะสันนิษฐานแบบนั้นต่อไป",
      zh: "它会被关掉。校车装上了GPS却不断故障，最后查明原因是司机自己把它关了。没有人解释过这些设备的用途，司机便假定其目的是抓他们开车不当——一个只会让他们受损、绝不会帮到他们的系统。而事实上，同样的设备本可以证明相反的事：路线质量、准点接送、一份可信的良好驾驶记录。这个教训是通用的。当一个系统的用途没有向被监测者解释清楚时，他们会假定最坏的可能用途，而且他们猜对的次数足以让他们继续这样假定。",
    },
  },
  {
    category: "The A-B-C-D Barriers",
    q: {
      en: "Design: why do citizen-facing platforms get built and then not used?",
      th: "การออกแบบ: ทำไมแพลตฟอร์มสำหรับประชาชนถึงสร้างเสร็จแล้วไม่มีคนใช้?",
      zh: "设计：为什么面向市民的平台建成后无人使用？",
    },
    a: {
      en: "Because they are designed to be complied with rather than chosen. The default government instinct is to build a system and then instruct residents to use it. Instruction produces the minimum: people do what they are told, once, and stop. The alternative is ordinary behavioural economics — give a reason to try, let the experience do the persuading, and let users bring in other users. This is the cheapest of the four barriers to fix and the most consistently skipped, because it is the one that looks like marketing rather than engineering. A platform with no adoption plan is an unfinished platform, not a finished platform with a marketing problem.",
      th: "เพราะถูกออกแบบมาให้ปฏิบัติตาม ไม่ใช่ให้เลือกใช้ สัญชาตญาณตั้งต้นของภาครัฐคือสร้างระบบแล้วสั่งให้ประชาชนใช้ การสั่งได้ผลลัพธ์ขั้นต่ำ คนทำตามที่บอกครั้งเดียวแล้วเลิก ทางเลือกคือเศรษฐศาสตร์พฤติกรรมธรรมดา ให้เหตุผลที่จะลอง ปล่อยให้ประสบการณ์เป็นตัวโน้มน้าว และให้ผู้ใช้ชวนผู้ใช้ นี่คืออุปสรรคที่แก้ถูกที่สุดในสี่ข้อ และเป็นข้อที่ถูกข้ามบ่อยที่สุด เพราะมันดูเหมือนงานการตลาดมากกว่างานวิศวกรรม แพลตฟอร์มที่ไม่มีแผนสร้างการใช้งาน คือแพลตฟอร์มที่ยังสร้างไม่เสร็จ ไม่ใช่แพลตฟอร์มที่เสร็จแล้วแต่มีปัญหาการตลาด",
      zh: "因为它们被设计成用来遵从的，而不是用来选择的。政府的默认本能是建好系统，然后要求居民使用。命令只能得到最低限度的结果：人们照做一次，然后停止。另一种做法是普通的行为经济学——给一个尝试的理由，让体验去说服，再让用户带来用户。这是四大障碍中修复成本最低、却最常被跳过的一个，因为它看起来像营销而不像工程。一个没有采用计划的平台是尚未完成的平台，而不是完成了却有营销问题的平台。",
    },
  },

  // ─── Investment & Economics (institutional finance reality) ───
  {
    category: "Investment & Economics",
    q: {
      en: "Where does the money for a Thai smart city project actually come from?",
      th: "งบประมาณของโครงการเมืองอัจฉริยะไทยมาจากไหนกันแน่?",
      zh: "泰国智慧城市项目的资金究竟从哪里来？",
    },
    a: {
      en: "Overwhelmingly from waiting for a central government allocation. Public-private partnership exists as a mechanism but is not yet the norm, and most municipalities and agencies default to the budget cycle because it is the familiar path. The consequence is timing: a request submitted now may be funded around two years later. For routine capital works that is tolerable. For anything responding to a live problem — flooding, air quality, an outbreak — the funding arrives after the window in which it would have mattered. Changing which mechanism cities reach for first matters more than adding money to any one of them.",
      th: "ส่วนใหญ่มาจากการรอจัดสรรงบจากส่วนกลาง การร่วมทุนรัฐ-เอกชน (PPP) มีอยู่ในฐานะกลไก แต่ยังไม่ใช่แนวปฏิบัติหลัก เทศบาลและหน่วยงานส่วนใหญ่จึงกลับไปใช้วงจรงบประมาณเพราะเป็นเส้นทางที่คุ้นเคย ผลที่ตามมาคือเรื่องจังหวะเวลา คำของบที่ยื่นวันนี้อาจได้รับจัดสรรราวสองปีให้หลัง สำหรับงานก่อสร้างตามปกติยังพอรับได้ แต่สำหรับสิ่งที่ตอบสนองปัญหาเฉพาะหน้า เช่น น้ำท่วม คุณภาพอากาศ หรือการระบาด งบจะมาถึงหลังพ้นช่วงเวลาที่มันจะมีความหมาย การเปลี่ยนว่าเมืองจะหยิบกลไกใดขึ้นมาใช้ก่อน จึงสำคัญกว่าการเพิ่มเงินในกลไกใดกลไกหนึ่ง",
      zh: "绝大多数来自等待中央政府拨款。公私合作（PPP）作为一种机制是存在的，但尚未成为常态，多数市镇和机构仍默认走预算周期，因为那是熟悉的路径。后果体现在时间上：今天提交的申请可能约两年后才获得拨款。对于常规基建，这尚可接受。但对于任何回应现实问题的事项——洪水、空气质量、疫情——资金抵达时，那个本可发挥作用的窗口已经关闭。改变城市优先选用哪种机制，比增加任何单一机制中的资金量更为重要。",
    },
  },
  {
    category: "Investment & Economics",
    q: {
      en: "What does it actually cost a city to wait for a government budget?",
      th: "การรอเงินงบประมาณมีต้นทุนต่อเมืองเท่าไรจริง ๆ?",
      zh: "等待政府预算，城市实际付出的代价是什么？",
    },
    a: {
      en: "The clearest way to see it is a city that floods every year. Funding for flood infrastructure arrives roughly two years after the request, and construction takes roughly two more — call it four to five years from decision to protection. On paper that is a normal delivery schedule. On the ground it is four to five more flood seasons. Residents move, manufacturers relocate, and prospective investors go elsewhere, all before the system is commissioned. By the time the project is finished it may be protecting a smaller city than the one that requested it. The unpriced item in every slow procurement is the population that left while it was pending, and people do not generally return to a place they have already left.",
      th: "วิธีที่เห็นชัดที่สุดคือมองเมืองที่น้ำท่วมทุกปี งบสำหรับโครงสร้างพื้นฐานป้องกันน้ำท่วมมาถึงราวสองปีหลังยื่นคำขอ และก่อสร้างอีกราวสองปี รวมราวสี่ถึงห้าปีนับจากตัดสินใจจนได้รับการป้องกัน บนกระดาษนี่คือกำหนดส่งมอบปกติ แต่บนพื้นที่จริงคือฤดูน้ำท่วมอีกสี่ถึงห้าครั้ง ผู้คนย้ายออก โรงงานย้ายฐาน นักลงทุนที่กำลังพิจารณาเปลี่ยนไปที่อื่น ทั้งหมดเกิดขึ้นก่อนระบบจะเปิดใช้ เมื่อโครงการเสร็จ มันอาจกำลังปกป้องเมืองที่เล็กกว่าเมืองที่ยื่นขอไว้ ต้นทุนที่ไม่เคยถูกตีราคาในทุกการจัดซื้อที่ล่าช้า คือประชากรที่จากไปในระหว่างรอ และคนมักไม่กลับไปยังที่ที่เขาจากมาแล้ว",
      zh: "最清楚的观察方式是看一座年年被淹的城市。防洪基建的资金约在申请两年后到位，施工再花约两年——从决策到获得保护约四到五年。在纸面上这是正常的交付周期。在现实中，这是又四到五个洪水季。居民迁走，制造商搬厂，潜在投资者转向别处，全都发生在系统启用之前。项目建成时，它保护的可能是一座比当初提出申请时更小的城市。每一次缓慢采购中未被计价的一项，是等待期间流失的人口——而人们通常不会回到自己已经离开的地方。",
    },
  },
  {
    category: "Investment & Economics",
    q: {
      en: "Could a Thai municipality raise its own money instead?",
      th: "เทศบาลไทยระดมทุนเองได้ไหม?",
      zh: "泰国市镇能否自行筹资？",
    },
    a: {
      en: "In principle yes, through municipal bonds, and multilateral lenders including the World Bank and the Asian Development Bank have indicated willingness to support a first case. The mechanism is straightforward: a municipality issues a bond, residents and institutions buy it at a return above a bank deposit, and the proceeds fund infrastructure that raises the city's economic capacity enough to service the coupon. The obstacle is not the finance, it is the precedent. A Thai municipality acting as an issuing entity is unfamiliar enough that no one wants to be the first, and the pilot case has yet to be assembled. Until one exists, the idea remains structurally sound and practically untested.",
      th: "โดยหลักการทำได้ ผ่านพันธบัตรท้องถิ่น และสถาบันการเงินระหว่างประเทศ รวมถึงธนาคารโลกและธนาคารพัฒนาเอเชีย ได้แสดงความพร้อมสนับสนุนกรณีแรก กลไกนั้นตรงไปตรงมา เทศบาลออกพันธบัตร ประชาชนและสถาบันซื้อโดยได้ผลตอบแทนสูงกว่าฝากธนาคาร และเงินที่ได้นำไปลงทุนโครงสร้างพื้นฐานที่ยกขีดความสามารถทางเศรษฐกิจของเมืองมากพอจะจ่ายดอกเบี้ยคืนได้ อุปสรรคไม่ใช่เรื่องการเงิน แต่เป็นเรื่องแบบอย่าง การที่เทศบาลไทยทำหน้าที่เป็นผู้ออกตราสารยังใหม่พอที่จะไม่มีใครอยากเป็นรายแรก และยังไม่มีกรณีนำร่องเกิดขึ้น ตราบใดที่ยังไม่มี แนวคิดนี้ก็ยังมั่นคงเชิงโครงสร้างแต่ไม่เคยถูกทดสอบจริง",
      zh: "原则上可以，通过市政债券，且包括世界银行和亚洲开发银行在内的多边贷款机构已表示愿意支持首个案例。机制很直接：市镇发行债券，居民和机构以高于银行存款的回报购买，所得资金投入能提升城市经济能力、足以偿付票息的基础设施。障碍不在金融，而在先例。泰国市镇作为发行主体仍属陌生，没有人愿意当第一个，试点案例尚未成形。在它出现之前，这个想法在结构上是成立的，在实践上则未经检验。",
    },
  },

  // ─── Official Measurement Standards (the real thresholds) ───
  {
    category: "Official Measurement Standards",
    q: {
      en: "What numbers does depa use to call a project successful?",
      th: "depa ใช้ตัวเลขอะไรตัดสินว่าโครงการสำเร็จ?",
      zh: "depa 用哪些数字来判定项目成功？",
    },
    a: {
      en: "Deliberately plain ones, chosen so a mayor can verify them without a consultant. Smart Economy: average local income above roughly 20,000 baht per month. Smart Environment: measurable reduction in carbon emissions, on the order of one percent per year within the designated area, alongside air, water and waste indicators. Smart Mobility: residents getting home meaningfully faster than before — around an hour is the working benchmark — and a fall in road accidents. The design principle is that a target nobody can measure is not a target. Each threshold is a floor for the domain, not a ceiling, and SCITI reports what is running rather than what was promised against these.",
      th: "ตัวเลขที่เรียบง่ายโดยตั้งใจ เลือกให้นายกเทศมนตรีตรวจสอบเองได้โดยไม่ต้องจ้างที่ปรึกษา เศรษฐกิจอัจฉริยะ รายได้เฉลี่ยในพื้นที่สูงกว่าราว 20,000 บาทต่อเดือน สิ่งแวดล้อมอัจฉริยะ ลดการปล่อยคาร์บอนได้อย่างวัดผลได้ ราวร้อยละหนึ่งต่อปีในพื้นที่ที่กำหนด ควบคู่กับตัวชี้วัดอากาศ น้ำ และขยะ การเดินทางอัจฉริยะ ประชาชนกลับถึงบ้านเร็วขึ้นอย่างมีนัยสำคัญ โดยราวหนึ่งชั่วโมงคือเกณฑ์ที่ใช้กันจริง และอุบัติเหตุบนถนนลดลง หลักการออกแบบคือ เป้าหมายที่ไม่มีใครวัดได้ ไม่ถือเป็นเป้าหมาย แต่ละเกณฑ์เป็นพื้นขั้นต่ำของด้านนั้น ไม่ใช่เพดาน และ SCITI รายงานสิ่งที่เดินระบบจริง ไม่ใช่สิ่งที่สัญญาไว้",
      zh: "刻意选用朴素的数字，让市长无需顾问也能自行核验。智慧经济：本地平均收入高于约每月20,000泰铢。智慧环境：可测量的碳排放下降，在指定区域内约为每年百分之一，并配合空气、水和废弃物指标。智慧交通：居民回家的时间显著缩短——约一小时是实际使用的基准——以及道路事故下降。设计原则是：无人能测量的目标就不是目标。每项阈值是该领域的下限而非上限，而 SCITI 报告的是实际运行的情况，而非对照这些指标所作出的承诺。",
    },
  },
  {
    category: "Official Measurement Standards",
    q: {
      en: "Why were the original certification metrics rewritten?",
      th: "ทำไมต้องเขียนเกณฑ์การรับรองชุดแรกใหม่?",
      zh: "为什么最初的认证指标被重写了？",
    },
    a: {
      en: "Because almost no city could meet them. The first set, written around the programme's launch, was drafted to a high engineering standard — technically defensible, and in practice unreachable for the municipalities it was aimed at. After about two years it was clear the bar was not filtering for quality, it was filtering out participation. The metrics were rewritten toward outcomes a city can observe directly: is the commute shorter, are there fewer accidents, is income up, are emissions down. This is worth knowing before reading any Thai certification figure: the standard was made simpler on purpose, and comparisons across the two eras are not like-for-like.",
      th: "เพราะแทบไม่มีเมืองไหนผ่านได้ ชุดแรกที่เขียนขึ้นตอนเริ่มโครงการถูกร่างตามมาตรฐานวิศวกรรมระดับสูง ซึ่งอธิบายได้ในทางเทคนิค แต่ในทางปฏิบัติเกินเอื้อมสำหรับเทศบาลที่เป็นกลุ่มเป้าหมาย ผ่านไปราวสองปีก็ชัดว่าเกณฑ์นั้นไม่ได้คัดกรองคุณภาพ แต่คัดคนออกจากการเข้าร่วม จึงเขียนเกณฑ์ใหม่ให้มุ่งที่ผลลัพธ์ที่เมืองสังเกตได้เอง คือการเดินทางสั้นลงไหม อุบัติเหตุน้อยลงไหม รายได้เพิ่มไหม การปล่อยมลพิษลดไหม เรื่องนี้ควรรู้ก่อนอ่านตัวเลขการรับรองใด ๆ ของไทย เพราะมาตรฐานถูกทำให้ง่ายลงโดยตั้งใจ และการเปรียบเทียบข้ามสองยุคไม่ใช่การเทียบบนฐานเดียวกัน",
      zh: "因为几乎没有城市能达标。项目启动之初制定的第一套指标是按高工程标准起草的——技术上站得住脚，但对其面向的市镇而言实际上遥不可及。约两年后可以看清，这道门槛筛的不是质量，而是把参与者筛掉了。指标随后被改写为城市可直接观察的结果：通勤是否更短、事故是否更少、收入是否上升、排放是否下降。在解读任何泰国认证数字之前，这一点值得知晓：标准是有意被简化的，跨越这两个时期的比较并非同一基准。",
    },
  },

  // ─── For Foreign Partners ───
  {
    category: "For Foreign Partners",
    q: {
      en: "What kind of foreign cooperation actually produces results in Thailand?",
      th: "ความร่วมมือจากต่างประเทศแบบไหนที่ได้ผลจริงในไทย?",
      zh: "哪一类国际合作在泰国真正产生成果？",
    },
    a: {
      en: "Pilots run on Thai sites, with Thai stakeholders, on a Thai problem. The pattern that works is a partner bringing capability to a real location and testing it against a live local issue — the learning lands because the context is the participants' own. The pattern that produces less is the study tour: flying Thai mayors abroad to see how a foreign technology solved a foreign city's problem. It is pleasant, it builds relationships, and it rarely converts into anything built, because the demonstration is calibrated to conditions the visitors do not go home to. If a foreign partner wants a project rather than a memorandum, the site should be in Thailand.",
      th: "โครงการนำร่องที่ทำในพื้นที่จริงของไทย กับผู้มีส่วนได้ส่วนเสียชาวไทย บนปัญหาของไทย รูปแบบที่ได้ผลคือพันธมิตรนำขีดความสามารถมาลงในพื้นที่จริงและทดสอบกับปัญหาที่เกิดขึ้นจริง การเรียนรู้ติดตัวเพราะบริบทเป็นของผู้เข้าร่วมเอง รูปแบบที่ได้ผลน้อยกว่าคือการดูงาน พาผู้บริหารเมืองไทยบินไปดูว่าเทคโนโลยีต่างประเทศแก้ปัญหาของเมืองต่างประเทศอย่างไร มันน่าประทับใจ สร้างความสัมพันธ์ได้ แต่ไม่ค่อยแปรเป็นสิ่งที่ถูกสร้างจริง เพราะการสาธิตถูกปรับให้เข้ากับเงื่อนไขที่ผู้มาดูงานไม่ได้กลับไปเจอ หากพันธมิตรต่างชาติต้องการโครงการ ไม่ใช่บันทึกความเข้าใจ พื้นที่ทดสอบควรอยู่ในประเทศไทย",
      zh: "在泰国的场地上、与泰国利益相关方一起、针对泰国问题开展的试点。行之有效的模式是伙伴把能力带到真实地点，针对当下的本地问题进行验证——学习之所以留得下，是因为情境属于参与者自己。成效较弱的模式是考察团：让泰国市长飞往国外，看外国技术如何解决外国城市的问题。这令人愉快、能建立关系，却很少转化为真正建成的东西，因为演示是按照访客回国后并不面对的条件校准的。如果外国伙伴想要的是项目而非备忘录，场地应当在泰国。",
    },
  },
  {
    category: "For Foreign Partners",
    q: {
      en: "Which international smart city programmes has Thailand actually run?",
      th: "ไทยเคยเข้าร่วมโครงการเมืองอัจฉริยะระหว่างประเทศใดบ้าง?",
      zh: "泰国实际参与过哪些国际智慧城市项目？",
    },
    a: {
      en: "Several, of two distinct kinds. Hands-on pilots include Smart JAMP with Japan's Ministry of Land, Infrastructure, Transport and Tourism, which put Japanese industry capability onto Thai sites, and Korea's K-City work alongside the Korea Development Institute. Capacity-building and networking programmes include the US-ASEAN Smart Cities Partnership, which paired ASEAN and American cities — Phuket with Las Vegas, Penang with Boston, Johor Bahru with Portland — and JICA's annual programme in Yokohama, and Seoul National University's ASEAN programme. Both kinds have value, but they buy different things: the pilots produced findings, the networks produced relationships across ASEAN ministries that did not previously know each other.",
      th: "หลายโครงการ แบ่งได้สองประเภท ประเภทลงมือทำจริงได้แก่ Smart JAMP ร่วมกับกระทรวงที่ดิน โครงสร้างพื้นฐาน คมนาคมและการท่องเที่ยวของญี่ปุ่น ซึ่งนำขีดความสามารถของภาคอุตสาหกรรมญี่ปุ่นลงพื้นที่จริงในไทย และโครงการ K-City ของเกาหลีร่วมกับสถาบันพัฒนาเกาหลี (KDI) ประเภทเสริมศักยภาพและสร้างเครือข่ายได้แก่ US-ASEAN Smart Cities Partnership ที่จับคู่เมืองอาเซียนกับเมืองอเมริกัน เช่น ภูเก็ตกับลาสเวกัส ปีนังกับบอสตัน ยะโฮร์บาห์รูกับพอร์ตแลนด์ รวมถึงโครงการประจำปีของ JICA ที่โยโกฮามา และโครงการอาเซียนของมหาวิทยาลัยแห่งชาติโซล ทั้งสองประเภทมีคุณค่า แต่ซื้อคนละสิ่ง โครงการนำร่องให้ข้อค้นพบ ส่วนเครือข่ายให้ความสัมพันธ์ระหว่างกระทรวงในอาเซียนที่เดิมไม่เคยรู้จักกัน",
      zh: "有若干项，分为两类。实操型试点包括与日本国土交通省合作的 Smart JAMP，它把日本产业能力投放到泰国现场；以及与韩国开发研究院（KDI）并行的韩国 K-City 项目。能力建设与网络型项目包括美国—东盟智慧城市伙伴关系，它将东盟城市与美国城市结对——普吉与拉斯维加斯、槟城与波士顿、新山与波特兰——以及 JICA 在横滨的年度项目和首尔大学的东盟项目。两类都有价值，但买到的东西不同：试点产出的是发现，网络产出的是此前彼此并不相识的东盟各部门之间的关系。",
    },
  },
  {
    category: "For Foreign Partners",
    q: {
      en: "What did the Phuket traffic pilot actually find?",
      th: "โครงการนำร่องจราจรภูเก็ตค้นพบอะไร?",
      zh: "普吉交通试点究竟发现了什么？",
    },
    a: {
      en: "That the problem was driver behaviour, not road capacity. Computer-vision cameras running continuously on the corridor toward the airport showed congestion forming because vehicles were changing lanes too frequently and too abruptly, creating bottlenecks that propagated backwards. Human observation had not caught this, and the intuitive fix — build more road — would not have addressed it. This is the clearest available argument for instrumenting a problem before funding a solution to it: the pilot cost a fraction of a road widening and pointed at a different intervention entirely. It is also a caution about assumption-led infrastructure spending, which is the more expensive error.",
      th: "พบว่าปัญหาคือพฤติกรรมผู้ขับขี่ ไม่ใช่ความจุของถนน กล้องคอมพิวเตอร์วิชันที่ทำงานต่อเนื่องบนเส้นทางมุ่งสู่สนามบินแสดงให้เห็นว่าการจราจรติดขัดเกิดจากรถเปลี่ยนเลนบ่อยและกะทันหันเกินไป ทำให้เกิดคอขวดที่ลามย้อนกลับไปด้านหลัง สายตามนุษย์จับสิ่งนี้ไม่ได้ และวิธีแก้ตามสัญชาตญาณคือสร้างถนนเพิ่ม ซึ่งไม่ได้แก้ที่เหตุ นี่คือข้อโต้แย้งที่ชัดที่สุดสำหรับการติดตั้งเครื่องมือวัดปัญหาก่อนจ่ายเงินแก้ปัญหา โครงการนำร่องใช้งบเพียงเศษเสี้ยวของการขยายถนน แต่ชี้ไปยังมาตรการที่ต่างออกไปโดยสิ้นเชิง และยังเป็นข้อเตือนใจเรื่องการลงทุนโครงสร้างพื้นฐานบนสมมติฐาน ซึ่งเป็นความผิดพลาดที่แพงกว่ามาก",
      zh: "问题出在驾驶行为，而非道路容量。在通往机场的路段上持续运行的计算机视觉摄像头显示，拥堵的成因是车辆变道过于频繁和突然，形成向后传导的瓶颈。人眼观察未能捕捉到这一点，而凭直觉的解法——多修路——并不能解决它。这是「先为问题装上测量，再为解法出资」最有力的论据：试点的成本只是道路拓宽的零头，却指向了一种完全不同的干预措施。它同时也是对以假设为依据的基建支出的警示，那是代价更高的错误。",
    },
  },
  {
    category: "For Foreign Partners",
    q: {
      en: "Does a foreign supplier need a Thai partner, and where must the data live?",
      th: "ผู้ขายต่างชาติต้องมีพันธมิตรไทยไหม และข้อมูลต้องเก็บที่ไหน?",
      zh: "外国供应商需要泰国合作伙伴吗？数据必须存放在哪里？",
    },
    a: {
      en: "Yes to a local system integrator, and data for government projects is expected to stay on Thai soil — own facility or colocation, but inside the country. The integrator requirement is not protectionism and is not unusual; the United States, Japan and Korea apply comparable expectations. The practical logic is single-point accountability: the integrator assembles components from several global vendors and is the party a city calls when anything breaks, rather than the city having to diagnose which upstream supplier is at fault. Foreign technology underneath that layer is entirely normal. What is not workable is a foreign vendor expecting to contract directly with a municipality and support it remotely.",
      th: "ต้องมีผู้รวมระบบ (system integrator) ในประเทศ และข้อมูลของโครงการภาครัฐต้องอยู่บนแผ่นดินไทย จะเป็นศูนย์ข้อมูลของตนเองหรือโคโลเคชันก็ได้ แต่ต้องอยู่ในประเทศ ข้อกำหนดเรื่องผู้รวมระบบไม่ใช่การกีดกันทางการค้าและไม่ใช่เรื่องผิดปกติ สหรัฐอเมริกา ญี่ปุ่น และเกาหลีก็มีข้อกำหนดลักษณะเดียวกัน เหตุผลเชิงปฏิบัติคือความรับผิดชอบจุดเดียว ผู้รวมระบบเป็นผู้ประกอบชิ้นส่วนจากผู้ขายระดับโลกหลายราย และเป็นคนที่เมืองโทรหาเมื่อมีอะไรเสีย แทนที่เมืองจะต้องวินิจฉัยเองว่าผู้ขายรายใดต้นทางเป็นต้นเหตุ เทคโนโลยีต่างชาติที่อยู่ใต้ชั้นนั้นเป็นเรื่องปกติทั้งสิ้น สิ่งที่ทำไม่ได้คือผู้ขายต่างชาติที่หวังทำสัญญาตรงกับเทศบาลแล้วซัพพอร์ตจากระยะไกล",
      zh: "需要本地系统集成商，且政府项目的数据须留在泰国境内——自建机房或托管皆可，但必须在国内。系统集成商的要求并非保护主义，也不罕见；美国、日本和韩国都有相当的要求。其实际逻辑是单点问责：集成商把来自多家全球供应商的组件组装起来，出问题时城市只需找他，而不必自行判断是哪一家上游供应商的责任。位于该层之下的外国技术完全正常。行不通的是外国供应商指望直接与市镇签约并远程支持。",
    },
  },
  {
    category: "For Foreign Partners",
    q: {
      en: "Can a project fly drones in Thailand?",
      th: "โครงการสามารถใช้โดรนในไทยได้ไหม?",
      zh: "项目可以在泰国使用无人机吗？",
    },
    a: {
      en: "Only with registration, and the requirement catches people out because it applies on possession, not on flying. A drone must be registered with the NBTC as radio equipment and, for camera-equipped units, with CAAT as an aircraft — both, not either, and within a short window of purchase or import regardless of whether it is ever flown. Penalties are real rather than nominal. Public-safety use by government carries different latitude, and that is where the strongest cases sit: forest fire detection, disaster survey, entering conditions too dangerous for people. Agriculture is the other large legitimate use, alongside urban survey work. Budget the permission timeline into the project plan, not after it.",
      th: "ได้ แต่ต้องขึ้นทะเบียน และข้อกำหนดนี้ทำให้หลายคนพลาด เพราะมีผลตั้งแต่การครอบครอง ไม่ใช่ตอนบิน โดรนต้องขึ้นทะเบียนกับ กสทช. ในฐานะเครื่องวิทยุคมนาคม และหากมีกล้องต้องขึ้นทะเบียนกับ CAAT ในฐานะอากาศยานด้วย ต้องทั้งสองอย่าง ไม่ใช่อย่างใดอย่างหนึ่ง และต้องทำภายในเวลาอันสั้นหลังซื้อหรือนำเข้า ไม่ว่าจะได้บินหรือไม่ก็ตาม บทลงโทษมีอยู่จริงไม่ใช่แค่ในนาม การใช้งานเพื่อความปลอดภัยสาธารณะโดยภาครัฐมีความยืดหยุ่นต่างออกไป และนั่นคือกรณีที่มีน้ำหนักที่สุด เช่น การตรวจจับไฟป่า การสำรวจภัยพิบัติ การเข้าไปในสภาพที่อันตรายเกินกว่าจะส่งคน เกษตรกรรมเป็นการใช้งานที่ชอบด้วยกฎหมายอีกกลุ่มใหญ่ ควบคู่กับงานสำรวจเมือง ควรวางกรอบเวลาขออนุญาตไว้ในแผนโครงการตั้งแต่ต้น ไม่ใช่ไว้ทีหลัง",
      zh: "可以，但必须登记，而这项要求常让人措手不及，因为它适用于持有而非飞行。无人机须向 NBTC（国家广播电视和电信委员会）登记为无线电设备；若配备摄像头，还须向 CAAT（民航局）登记为航空器——两者都要，而非二选一，且须在购买或进口后的短时间内完成，无论是否实际飞行。处罚是实质性的，而非象征性的。政府用于公共安全的用途有不同的空间，而最有力的案例正在于此：林火探测、灾害勘查、进入对人类过于危险的环境。农业是另一大类合法用途，此外还有城市勘测工作。请把审批时间纳入项目计划之内，而不是事后再说。",
    },
  },

  // ─── Success / cross-city learning ───
  {
    category: "Success",
    q: {
      en: "How does a good idea travel from one Thai city to another?",
      th: "ไอเดียที่ดีเดินทางจากเมืองหนึ่งไปอีกเมืองอย่างไร?",
      zh: "一个好点子如何从泰国的一座城市传到另一座？",
    },
    a: {
      en: "Less reliably than it should, and the fix is a change of framing: steal and improve. The unhelpful assumption is that every city needs an original identity — that if Rayong leads on health data then health data is Rayong's, and another city should find its own theme. That is a waste of a working solution. If Rayong's approach functions, another city should copy it and adapt it. If Yala has held among the strongest environmental records for decades, take the method. The goal is not originality per city, it is the fastest possible spread of what already works. What is missing is the connective layer that makes good practice visible between cities — which is one of the reasons this index publishes city-by-city rather than only national totals.",
      th: "เดินทางได้ไม่ดีเท่าที่ควร และทางแก้คือเปลี่ยนกรอบคิดเป็น ขโมยแล้วทำให้ดีขึ้น สมมติฐานที่ไม่ช่วยอะไรคือทุกเมืองต้องมีอัตลักษณ์เฉพาะของตน ว่าถ้าระยองนำเรื่องข้อมูลสุขภาพ เรื่องนั้นก็เป็นของระยอง เมืองอื่นต้องไปหาธีมของตัวเอง นั่นคือการปล่อยของที่ใช้ได้จริงให้เสียเปล่า ถ้าวิธีของระยองใช้ได้ เมืองอื่นควรลอกแล้วปรับ ถ้ายะลารักษาสถิติด้านสิ่งแวดล้อมได้ดีที่สุดกลุ่มหนึ่งมาหลายสิบปี ก็เอาวิธีนั้นมาใช้ เป้าหมายไม่ใช่ความเป็นต้นฉบับของแต่ละเมือง แต่คือการกระจายสิ่งที่ได้ผลอยู่แล้วให้เร็วที่สุด สิ่งที่ขาดคือชั้นเชื่อมต่อที่ทำให้แนวปฏิบัติที่ดีมองเห็นได้ระหว่างเมือง ซึ่งเป็นเหตุผลหนึ่งที่ดัชนีนี้เผยแพร่รายเมือง ไม่ใช่เพียงยอดรวมระดับประเทศ",
      zh: "远不如应有的可靠，而解法是换一个思路：拿来，并改进。无益的假设是每座城市都需要独创的身份——若罗勇在健康数据上领先，那健康数据就是罗勇的，别的城市该另找主题。这是在浪费一个已经跑通的方案。如果罗勇的做法有效，别的城市就该照搬并调整。如果耶拉数十年来保持着最好的环境记录之一，就把方法拿过来。目标不是每座城市各自独创，而是让已经奏效的东西尽可能快地扩散。缺失的是让良好实践在城市之间可见的连接层——这也是本指数逐城发布、而不只发布全国汇总的原因之一。",
    },
  },
  {
    category: "Success",
    q: {
      en: "Why do university-born pilots often stall?",
      th: "ทำไมโครงการนำร่องที่เกิดในมหาวิทยาลัยมักไปต่อไม่ได้?",
      zh: "为什么源自大学的试点项目常常停滞？",
    },
    a: {
      en: "Because a research project and a public service have different survival requirements. Thailand's best-known community air-quality sensing work began inside a university, which is a natural origin: academic teams need projects for publication and advancement, and government has funding channels ready to support them. What such a project usually lacks is a business model — a maintenance path, a cash flow, and a reason for the user base to keep growing after the paper is published. Without those, accuracy decays as sensors fail and participation thins, and a technically sound idea quietly stops being a service. This is the strongest argument for routing promising pilots into a partnership structure early, while the work is still good.",
      th: "เพราะโครงการวิจัยกับบริการสาธารณะมีเงื่อนไขการอยู่รอดต่างกัน งานตรวจวัดคุณภาพอากาศระดับชุมชนที่รู้จักกันดีที่สุดของไทยเริ่มต้นในมหาวิทยาลัย ซึ่งเป็นจุดกำเนิดที่เป็นธรรมชาติ ทีมวิชาการต้องการโครงการเพื่อการตีพิมพ์และความก้าวหน้า และภาครัฐมีช่องทางทุนพร้อมสนับสนุน สิ่งที่โครงการแบบนี้มักขาดคือแบบจำลองธุรกิจ ได้แก่ เส้นทางการบำรุงรักษา กระแสเงินสด และเหตุผลที่ฐานผู้ใช้จะเติบโตต่อหลังบทความตีพิมพ์เสร็จ เมื่อไม่มีสิ่งเหล่านี้ ความแม่นยำจะถดถอยตามเซ็นเซอร์ที่ทยอยเสียและการมีส่วนร่วมที่เบาบางลง แล้วไอเดียที่ดีในทางเทคนิคก็เงียบหายจากการเป็นบริการ นี่คือเหตุผลที่หนักแน่นที่สุดในการผลักโครงการนำร่องที่มีแวว เข้าสู่โครงสร้างความร่วมมือตั้งแต่เนิ่น ๆ ขณะที่งานยังดีอยู่",
      zh: "因为研究项目与公共服务的存活条件不同。泰国最知名的社区空气质量监测工作起源于大学，这是很自然的出身：学术团队需要项目用于发表和晋升，政府也有现成的资助渠道支持。这类项目通常缺少的是商业模式——维护路径、现金流，以及论文发表之后用户群继续增长的理由。缺了这些，传感器陆续失效、参与度稀薄，准确度随之衰减，一个技术上成立的想法便悄然不再是一项服务。这正是尽早把有潜力的试点导入合作结构、趁工作还处于良好状态时就动手的最有力理由。",
    },
  },

  // ─── Reality Check (technology adoption) ───
  {
    category: "Reality Check",
    q: {
      en: "Is AI actually being used inside Thai local government?",
      th: "ปัญญาประดิษฐ์ถูกใช้จริงในหน่วยงานท้องถิ่นไทยหรือยัง?",
      zh: "人工智能在泰国地方政府中真的被使用了吗？",
    },
    a: {
      en: "Barely, and the obstacle is reputation rather than capability. Adoption in Thailand is concentrated in general-purpose chat assistants used for light tasks; the applications that would matter to a municipality are largely untouched. The reason is a belief that AI is difficult and expensive, held most firmly by people who have not tried it. The genuine municipal use is unglamorous: removing repetitive, labour-intensive and dangerous work — transcribing meetings, monitoring water levels with inexpensive sensors, scheduling collection rounds, watching for forest fire. Meanwhile the economics underneath have shifted sharply. Capabilities that recently required a large foreign contract, including working city digital twins, can now be prototyped in-house with open tooling. Cities that learn to prototype will specify better contracts even when they still buy.",
      th: "แทบยังไม่ถูกใช้ และอุปสรรคคือภาพจำ ไม่ใช่ขีดความสามารถ การใช้งานในไทยกระจุกอยู่ที่ผู้ช่วยสนทนาทั่วไปสำหรับงานเบา ๆ ส่วนการใช้งานที่จะมีความหมายต่อเทศบาลยังแทบไม่ถูกแตะ เหตุผลคือความเชื่อว่าปัญญาประดิษฐ์นั้นยากและแพง ซึ่งคนที่เชื่อแน่นที่สุดคือคนที่ยังไม่เคยลอง การใช้งานจริงในระดับเทศบาลนั้นไม่หวือหวา คือการตัดงานที่ซ้ำซาก ใช้แรงงานมาก และอันตรายออกไป เช่น ถอดเทปการประชุม เฝ้าระดับน้ำด้วยเซ็นเซอร์ราคาถูก จัดรอบเก็บขยะ และเฝ้าระวังไฟป่า ขณะเดียวกันเศรษฐศาสตร์เบื้องหลังก็เปลี่ยนไปมาก ความสามารถที่เมื่อไม่นานมานี้ต้องใช้สัญญากับต่างชาติมูลค่าสูง รวมถึงแฝดดิจิทัลของเมืองที่ใช้งานได้จริง ปัจจุบันสร้างต้นแบบเองได้ด้วยเครื่องมือเปิด เมืองที่หัดสร้างต้นแบบจะเขียนสัญญาได้ดีขึ้น แม้สุดท้ายยังเลือกซื้อก็ตาม",
      zh: "几乎还没有，障碍在于名声而非能力。泰国的采用集中于用来处理轻量任务的通用聊天助手；真正对市镇有意义的应用基本无人触及。原因是一种「人工智能既难又贵」的认知，而抱持最坚定的，恰是尚未尝试过的人。真正的市政用途并不炫目：消除重复、劳动密集和危险的工作——会议转录、用廉价传感器监测水位、规划收运班次、监看林火。与此同时，底层的经济账已急剧改变。不久前还需要一份高额外国合同才能获得的能力，包括可用的城市数字孪生，如今已可用开放工具在内部做出原型。学会做原型的城市，即使最终仍选择采购，也能写出更好的合同。",
    },
  },
  {
    category: "Reality Check",
    q: {
      en: "Environment or economy — which does Thailand actually prioritise?",
      th: "สิ่งแวดล้อมหรือเศรษฐกิจ — ไทยให้ความสำคัญกับอะไรกันแน่?",
      zh: "环境还是经济——泰国究竟以何为先？",
    },
    a: {
      en: "Government prioritises environment; residents prioritise income; and the distance between those two answers is the real governing problem. The state's position is defensible on its own terms — the highest GDP in the region is worth little if the air shortens life expectancy, and a city cannot draw clean water from its own canals the way a village can. But a household worried about tonight is not going to organise around a projection for 2035. Asking it to is not a communications failure, it is a sequencing failure. Long-term environmental programmes gain public support when short-term livelihood is already secure, which means the environmental agenda depends on the economic one being addressed first, not alongside.",
      th: "ภาครัฐให้ความสำคัญกับสิ่งแวดล้อม ประชาชนให้ความสำคัญกับรายได้ และระยะห่างระหว่างสองคำตอบนี้คือโจทย์การบริหารที่แท้จริง จุดยืนของรัฐมีเหตุผลในตัวเอง เพราะต่อให้มี GDP สูงที่สุดในภูมิภาคก็มีความหมายน้อย หากอากาศทำให้อายุขัยสั้นลง และเมืองก็ตักน้ำสะอาดจากคลองของตัวเองแบบหมู่บ้านไม่ได้ แต่ครัวเรือนที่กังวลเรื่องมื้อค่ำคืนนี้ย่อมไม่รวมตัวกันเพื่อการคาดการณ์ปี 2578 การเรียกร้องเช่นนั้นไม่ใช่ความล้มเหลวด้านการสื่อสาร แต่เป็นความล้มเหลวด้านลำดับ โครงการสิ่งแวดล้อมระยะยาวจะได้รับแรงสนับสนุนเมื่อความเป็นอยู่ระยะสั้นมั่นคงแล้ว ซึ่งแปลว่าวาระสิ่งแวดล้อมขึ้นอยู่กับการแก้วาระเศรษฐกิจก่อน ไม่ใช่ไปพร้อมกัน",
      zh: "政府以环境为先，居民以收入为先，而这两个答案之间的距离，才是真正的治理难题。国家的立场自有其道理——若空气会缩短寿命，区域内最高的GDP也价值有限；城市也无法像村庄那样从自家运河取用清洁水源。但一个为今晚发愁的家庭，不会围绕2035年的预测来组织行动。要求他们这样做，不是沟通的失败，而是次序的失败。长期环境议程要获得公众支持，前提是短期生计已经稳固——这意味着环境议程依赖于经济议程先被解决，而不是与之并行。",
    },
  },
];

const CATEGORIES = [...new Set(FAQS.map(f => f.category))];

export default function KnowledgePage({ locale }: Props) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [listRef, listVisible] = useInView(0.1);

  const filtered = useMemo(() => {
    return FAQS.filter(f => {
      const qText = f.q[locale].toLowerCase();
      const aText = f.a[locale].toLowerCase();
      const s = search.toLowerCase();
      const matchesSearch = !search || qText.includes(s) || aText.includes(s);
      const matchesCategory = activeCategory === "all" || f.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [search, activeCategory, locale]);

  return (
    <div className="knowledge-page">
      <section className="section rankings-hero reveal visible">
        <p className="eyebrow">{translate(locale, { en: "SCITI Knowledge Base", th: "คลังความรู้ SCITI", zh: "SCITI 知识库" })}</p>
        {/* §11.7 — this inline clamp capped at 2.5rem = 40px, so /knowledge was the
            only page whose <h1> sat barely above its section headings while
            every other route ran 64px. Webflow rule 2: hierarchy by scale has
            to mean the same thing on every page. Removed — .hero-title
            already carries the house display size. */}
        <h1 className="hero-title">
          {locale === "th" ? "คลังความรู้เมืองอัจฉริยะ" : locale === "zh" ? "智慧城市知识库" : "Smart City Knowledge Base"}
        </h1>
        <p className="hero-strapline">
          {locale === "th"
            ? `คำถามที่พบบ่อย กลั่นจากข้อเท็จจริงเชิงสถาบันและความโปร่งใสของข้อมูล`
            : locale === "zh"
              ? `基于机构真实性和数据透明度的常见问题解答`
            : "Practical FAQ distilled from institutional reality and data transparency."}
        </p>
      </section>

      <section ref={listRef} className={`section reveal stagger-1 ${listVisible ? "visible" : ""}`}>
        <input
          id="kb-search"
          type="text"
          className="kb-search shadow-premium"
          aria-label={translate(locale, { en: "Search the knowledge base", th: "ค้นหาในคลังความรู้", zh: "搜索知识库" })}
          placeholder={locale === "th" ? "ค้นหา..." : locale === "zh" ? "搜索..." : "Search..."}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <div className="kb-categories">
          <button
            className={`filter-btn ${activeCategory === "all" ? "active" : ""}`}
            onClick={() => setActiveCategory("all")}
          >
            {translate(locale, { en: "All", th: "ทั้งหมด", zh: "全部" })} ({FAQS.length})
          </button>
          {CATEGORIES.map(cat => {
            const count = FAQS.filter(f => f.category === cat).length;
            return (
              <button
                key={cat}
                className={`filter-btn ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {localiseCategory(cat, locale)} ({count})
              </button>
            );
          })}
        </div>

        <p className="kb-count">{filtered.length} {translate(locale, { en: "results", th: "ผลลัพธ์", zh: "项结果" })}</p>

        <div className="kb-list">
          {filtered.map((faq, i) => (
            <details key={i} className="kb-item glass-card shadow-premium">
              <summary className="kb-question">
                <span className="kb-cat-badge">{localiseCategory(faq.category, locale)}</span>
                {faq.q[locale]}
              </summary>
              <p className="kb-answer">{faq.a[locale]}{faq.source && <> <a href={faq.source.url} target="_blank" rel="noreferrer">{faq.source.label} ↗</a></>}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
