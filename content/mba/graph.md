# MBA Core — แก่นหลักสูตรบริหารธุรกิจมหาบัณฑิต — knowledge graph

Generated from `content/mba/graph.yaml` by `scripts/graph_check.py`. Do not edit by hand.

```mermaid
flowchart LR
  subgraph foundations["พื้นฐานการจัดการและการคิดเชิงธุรกิจ"]
    business-model-basics["ธุรกิจสร้างและเก็บเกี่ยวมูลค่าอย่างไร (Value Creation และ Business Model Canvas)"]
    management-functions["หน้าที่การจัดการ (POLC) และรูปแบบองค์กรธุรกิจ"]
    business-math-toolkit["คณิตศาสตร์ธุรกิจที่ใช้ทุกวัน (เปอร์เซ็นต์ อัตราการเติบโต CAGR ค่าเฉลี่ยถ่วงน้ำหนัก)"]
  end
  subgraph quant-analytics["สถิติและการวิเคราะห์ข้อมูลเพื่อการตัดสินใจ"]
    descriptive-stats-probability["สถิติเชิงพรรณนาและความน่าจะเป็นพื้นฐาน"]
    sampling-inference["การสุ่มตัวอย่าง ช่วงความเชื่อมั่น และการทดสอบสมมติฐาน"]
    regression-analysis["การวิเคราะห์การถดถอย (Simple และ Multiple Regression) สำหรับผู้บริหาร"]
    experiments-ab-testing["การทดลองและ A/B Testing"]
    decision-analysis["การวิเคราะห์การตัดสินใจภายใต้ความไม่แน่นอน (Decision Tree และ Expected Value)"]
    optimization-simulation["Optimization (Linear Programming) และ Monte Carlo Simulation"]
  end
  subgraph economics["เศรษฐศาสตร์สำหรับผู้บริหาร"]
    supply-demand-elasticity["อุปสงค์ อุปทาน และความยืดหยุ่น (Elasticity)"]
    costs-production["ต้นทุนการผลิต ต้นทุนส่วนเพิ่ม และการประหยัดจากขนาด"]
    market-structures-pricing["โครงสร้างตลาดและการตั้งราคาเมื่อมีอำนาจตลาด (Price Discrimination และ Bundling)"]
    game-theory["ทฤษฎีเกมและการตัดสินใจเชิงกลยุทธ์ระหว่างคู่แข่ง"]
    market-failure-policy["ความล้มเหลวของตลาดและบทบาทของรัฐ"]
    macro-economy["เศรษฐศาสตร์มหภาค: GDP เงินเฟ้อ ดอกเบี้ย และนโยบายการเงินการคลัง"]
    exchange-rates-trade["อัตราแลกเปลี่ยนและการค้าระหว่างประเทศ"]
  end
  subgraph financial-accounting["การบัญชีการเงินและการอ่านงบการเงิน"]
    accounting-equation-accrual["สมการบัญชี การบันทึกบัญชีคู่ และเกณฑ์คงค้าง (Accrual Basis)"]
    three-statements["งบการเงินหลัก 3 งบและความเชื่อมโยง"]
    recognition-measurement["การรับรู้รายได้ สินค้าคงเหลือ ค่าเสื่อมราคา และสัญญาเช่า (TFRS)"]
    ratio-analysis["การวิเคราะห์อัตราส่วนทางการเงินและ DuPont"]
    earnings-quality["คุณภาพกำไรและสัญญาณเตือนในงบการเงิน"]
  end
  subgraph managerial-accounting["การบัญชีบริหารและการควบคุม"]
    cost-behavior-cvp["พฤติกรรมต้นทุนและการวิเคราะห์ต้นทุน-ปริมาณ-กำไร (CVP / จุดคุ้มทุน)"]
    product-costing-abc["การคำนวณต้นทุนผลิตภัณฑ์และ Activity-Based Costing"]
    relevant-costing["ต้นทุนที่เกี่ยวข้องกับการตัดสินใจระยะสั้น (Relevant Cost)"]
    budgeting-variance["การจัดทำงบประมาณและการวิเคราะห์ผลต่าง (Variance Analysis)"]
    performance-control["ศูนย์ความรับผิดชอบ การวัดผลการดำเนินงาน และราคาโอน"]
  end
  subgraph corporate-finance["การเงินธุรกิจและการประเมินมูลค่า"]
    time-value-money["มูลค่าเงินตามเวลา (Time Value of Money)"]
    bond-stock-valuation["การประเมินมูลค่าหุ้นกู้และหุ้นสามัญ"]
    capital-budgeting["การจัดงบลงทุน: กระแสเงินสดส่วนเพิ่ม NPV และ IRR"]
    risk-return-capm["ความเสี่ยง ผลตอบแทน การกระจายความเสี่ยง และ CAPM"]
    cost-of-capital["ต้นทุนเงินทุน (WACC) และอัตราคิดลดของโครงการ"]
    capital-structure-payout["โครงสร้างเงินทุนและนโยบายจ่ายผลตอบแทนผู้ถือหุ้น"]
    valuation-dcf-multiples["การประเมินมูลค่ากิจการด้วย DCF และ Multiples"]
    working-capital["การบริหารเงินทุนหมุนเวียนและการพยากรณ์กระแสเงินสด"]
  end
  subgraph marketing["การจัดการการตลาด"]
    customer-insight-research["การวิจัยตลาดและ Customer Insight"]
    stp-positioning["การแบ่งส่วนตลาด การเลือกตลาดเป้าหมาย และการวางตำแหน่ง (STP)"]
    marketing-mix["ส่วนประสมทางการตลาด (4P/7P) และวงจรชีวิตผลิตภัณฑ์"]
    pricing-strategy["กลยุทธ์การตั้งราคา"]
    brand-equity["การสร้างและบริหารแบรนด์ (Brand Equity)"]
    customer-lifetime-value["มูลค่าลูกค้าตลอดอายุ (CLV) การรักษาลูกค้า และ CAC"]
    digital-marketing["การตลาดดิจิทัล Funnel และการวัดผลช่องทาง"]
  end
  subgraph operations["การจัดการการดำเนินงานและซัพพลายเชน"]
    process-analysis["การวิเคราะห์กระบวนการ คอขวด และ Little's Law"]
    demand-forecasting["การพยากรณ์ความต้องการและการวางแผน (S&OP)"]
    inventory-management["การบริหารสินค้าคงคลัง (EOQ Safety Stock Newsvendor)"]
    quality-lean["การจัดการคุณภาพ Six Sigma และ Lean"]
    supply-chain["การจัดการซัพพลายเชนและความเสี่ยงในซัพพลายเชน"]
    project-management["การบริหารโครงการ (Critical Path) และ Agile"]
  end
  subgraph org-behavior["พฤติกรรมองค์การ ภาวะผู้นำ และการบริหารคน"]
    motivation-performance["แรงจูงใจและผลการปฏิบัติงาน"]
    teams-psych-safety["การทำงานเป็นทีมและความปลอดภัยทางจิตใจ (Psychological Safety)"]
    leadership-styles["ภาวะผู้นำและรูปแบบการนำ"]
    power-influence["อำนาจ อิทธิพล และการเมืองในองค์การ"]
    culture-org-design["วัฒนธรรมองค์การและการออกแบบโครงสร้างองค์การ"]
    leading-change["การนำการเปลี่ยนแปลงในองค์การ"]
    hrm-talent["การบริหารทรัพยากรมนุษย์และการจัดการคนเก่ง"]
    people-analytics["People Analytics"]
  end
  subgraph decisions-negotiation["การตัดสินใจ การเจรจาต่อรอง และการสื่อสาร"]
    decision-biases["อคติในการตัดสินใจและการลดอคติ (Behavioral Decision Making)"]
    negotiation-fundamentals["พื้นฐานการเจรจาต่อรอง (BATNA ZOPA และ Anchoring)"]
    integrative-negotiation["การเจรจาแบบสร้างมูลค่าร่วม (Integrative Negotiation)"]
    managerial-communication["การสื่อสารเชิงบริหาร (Pyramid Principle และ Storytelling ด้วยข้อมูล)"]
  end
  subgraph strategy["การจัดการเชิงกลยุทธ์"]
    industry-analysis["การวิเคราะห์อุตสาหกรรม (Five Forces และ PESTEL)"]
    competitive-advantage["ความได้เปรียบทางการแข่งขัน กลยุทธ์ทั่วไป และห่วงโซ่คุณค่า"]
    resources-vrio["ทรัพยากร ความสามารถหลัก และ VRIO"]
    competitive-dynamics["พลวัตการแข่งขันและ Blue Ocean"]
    corporate-strategy["กลยุทธ์ระดับองค์กร: การขยายขอบเขต การควบรวมกิจการ และพันธมิตร"]
    global-strategy["กลยุทธ์ระดับโลกและการเข้าสู่ตลาดต่างประเทศ"]
    strategy-execution["การนำกลยุทธ์ไปปฏิบัติ (Balanced Scorecard และ OKR)"]
  end
  subgraph digital-innovation["นวัตกรรม เทคโนโลยีดิจิทัล และ AI"]
    disruptive-innovation["นวัตกรรมแบบพลิกโฉม (Disruptive Innovation)"]
    design-thinking["Design Thinking"]
    platforms-network-effects["ธุรกิจแพลตฟอร์มและ Network Effects"]
    digital-transformation["การเปลี่ยนผ่านสู่ดิจิทัล (Digital Transformation)"]
    ai-for-managers["AI และ Data Science สำหรับผู้บริหาร"]
  end
  subgraph entrepreneurship["การเป็นผู้ประกอบการและธุรกิจครอบครัว"]
    lean-startup["การค้นหาโอกาสและ Lean Startup"]
    unit-economics["Unit Economics, Burn Rate และ Runway"]
    venture-financing["การระดมทุนสตาร์ทอัพและการคำนวณ Dilution"]
    family-business["การบริหารธุรกิจครอบครัวและการสืบทอดกิจการ"]
  end
  subgraph ethics-governance["จริยธรรม ธรรมาภิบาล ESG และกฎหมายธุรกิจ"]
    ethical-frameworks["กรอบคิดทางจริยธรรมและการตัดสินใจเชิงจริยธรรม"]
    corporate-governance["บรรษัทภิบาลและปัญหาตัวแทน (Agency Problem)"]
    stakeholders-esg["ผู้มีส่วนได้ส่วนเสียและการรายงาน ESG"]
    sustainability-strategy["ความยั่งยืนในฐานะกลยุทธ์ธุรกิจ"]
    business-law["กฎหมายธุรกิจที่ผู้บริหารต้องรู้ (สัญญา บริษัท ทรัพย์สินทางปัญญา PDPA การแข่งขันทางการค้า)"]
  end
  subgraph capstone["กรณีศึกษาเชิงบูรณาการ (Capstone)"]
    case-method["วิธีวิเคราะห์กรณีศึกษา (Case Method)"]
    financial-model["การสร้างแบบจำลองทางการเงินและแผนธุรกิจ"]
    case-growth["กรณีศึกษา: การขยายธุรกิจสู่ต่างประเทศ"]
    case-turnaround["กรณีศึกษา: การพลิกฟื้นกิจการ (Turnaround)"]
    case-disruption["กรณีศึกษา: ธุรกิจดั้งเดิมเผชิญคู่แข่งดิจิทัลและแรงกดดันด้าน ESG"]
  end
  business-math-toolkit --> descriptive-stats-probability
  descriptive-stats-probability --> sampling-inference
  sampling-inference --> regression-analysis
  sampling-inference --> experiments-ab-testing
  descriptive-stats-probability --> decision-analysis
  decision-analysis --> optimization-simulation
  business-math-toolkit --> supply-demand-elasticity
  supply-demand-elasticity --> costs-production
  costs-production --> market-structures-pricing
  market-structures-pricing --> game-theory
  market-structures-pricing --> market-failure-policy
  supply-demand-elasticity --> macro-economy
  macro-economy --> exchange-rates-trade
  business-model-basics --> accounting-equation-accrual
  accounting-equation-accrual --> three-statements
  three-statements --> recognition-measurement
  three-statements --> ratio-analysis
  ratio-analysis --> earnings-quality
  recognition-measurement --> earnings-quality
  accounting-equation-accrual --> cost-behavior-cvp
  business-math-toolkit --> cost-behavior-cvp
  cost-behavior-cvp --> product-costing-abc
  cost-behavior-cvp --> relevant-costing
  costs-production --> relevant-costing
  cost-behavior-cvp --> budgeting-variance
  budgeting-variance --> performance-control
  business-math-toolkit --> time-value-money
  time-value-money --> bond-stock-valuation
  time-value-money --> capital-budgeting
  three-statements --> capital-budgeting
  bond-stock-valuation --> risk-return-capm
  descriptive-stats-probability --> risk-return-capm
  risk-return-capm --> cost-of-capital
  capital-budgeting --> cost-of-capital
  cost-of-capital --> capital-structure-payout
  cost-of-capital --> valuation-dcf-multiples
  ratio-analysis --> valuation-dcf-multiples
  ratio-analysis --> working-capital
  time-value-money --> working-capital
  descriptive-stats-probability --> customer-insight-research
  customer-insight-research --> stp-positioning
  stp-positioning --> marketing-mix
  marketing-mix --> pricing-strategy
  market-structures-pricing --> pricing-strategy
  stp-positioning --> brand-equity
  marketing-mix --> customer-lifetime-value
  time-value-money --> customer-lifetime-value
  customer-lifetime-value --> digital-marketing
  experiments-ab-testing --> digital-marketing
  business-math-toolkit --> process-analysis
  descriptive-stats-probability --> demand-forecasting
  process-analysis --> inventory-management
  demand-forecasting --> inventory-management
  process-analysis --> quality-lean
  inventory-management --> supply-chain
  process-analysis --> project-management
  management-functions --> motivation-performance
  motivation-performance --> teams-psych-safety
  motivation-performance --> leadership-styles
  leadership-styles --> power-influence
  management-functions --> culture-org-design
  leadership-styles --> leading-change
  culture-org-design --> leading-change
  motivation-performance --> hrm-talent
  culture-org-design --> hrm-talent
  hrm-talent --> people-analytics
  regression-analysis --> people-analytics
  decision-analysis --> decision-biases
  decision-biases --> negotiation-fundamentals
  negotiation-fundamentals --> integrative-negotiation
  management-functions --> managerial-communication
  market-structures-pricing --> industry-analysis
  industry-analysis --> competitive-advantage
  cost-behavior-cvp --> competitive-advantage
  process-analysis --> competitive-advantage
  competitive-advantage --> resources-vrio
  game-theory --> competitive-dynamics
  competitive-advantage --> competitive-dynamics
  resources-vrio --> corporate-strategy
  valuation-dcf-multiples --> corporate-strategy
  corporate-strategy --> global-strategy
  exchange-rates-trade --> global-strategy
  competitive-advantage --> strategy-execution
  performance-control --> strategy-execution
  culture-org-design --> strategy-execution
  competitive-advantage --> disruptive-innovation
  customer-insight-research --> design-thinking
  competitive-advantage --> platforms-network-effects
  customer-lifetime-value --> platforms-network-effects
  disruptive-innovation --> digital-transformation
  leading-change --> digital-transformation
  regression-analysis --> ai-for-managers
  digital-transformation --> ai-for-managers
  business-model-basics --> lean-startup
  design-thinking --> lean-startup
  experiments-ab-testing --> lean-startup
  customer-lifetime-value --> unit-economics
  cost-behavior-cvp --> unit-economics
  unit-economics --> venture-financing
  valuation-dcf-multiples --> venture-financing
  corporate-governance --> family-business
  management-functions --> ethical-frameworks
  three-statements --> corporate-governance
  ethical-frameworks --> corporate-governance
  corporate-governance --> stakeholders-esg
  stakeholders-esg --> sustainability-strategy
  competitive-advantage --> sustainability-strategy
  management-functions --> business-law
  competitive-advantage --> case-method
  managerial-communication --> case-method
  valuation-dcf-multiples --> financial-model
  budgeting-variance --> financial-model
  working-capital --> financial-model
  case-method --> case-growth
  global-strategy --> case-growth
  capital-budgeting --> case-growth
  supply-chain --> case-growth
  case-method --> case-turnaround
  earnings-quality --> case-turnaround
  working-capital --> case-turnaround
  leading-change --> case-turnaround
  case-method --> case-disruption
  digital-transformation --> case-disruption
  platforms-network-effects --> case-disruption
  sustainability-strategy --> case-disruption
```
