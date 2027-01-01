# Cyber Security Incident Response — knowledge graph

Generated from `content/incident-response/graph.yaml` by `scripts/graph_check.py`. Do not edit by hand.

```mermaid
flowchart LR
  subgraph ir-foundations["IR foundations and lifecycle models"]
    ir-terminology["Events, alerts, incidents and breaches"]
    nist-ir-lifecycle["NIST SP 800-61: from the four-phase lifecycle to the CSF 2.0 profile"]
    picerl-iso27035["SANS PICERL, ISO/IEC 27035 and how the models map"]
    severity-prioritization["Incident severity and prioritization"]
  end
  subgraph ir-preparation["Preparation and the IR program"]
    ir-plan-playbooks["IR policy, plan, playbooks and runbooks"]
    csirt-roles["CSIRT models and incident roles"]
    forensic-readiness["Forensic readiness: logging, visibility and the jump kit"]
    tabletop-exercises["Tabletop exercises and IR metrics"]
  end
  subgraph adversary-models["Adversary models and frameworks"]
    kill-chains["Kill chains: Lockheed Martin and the Unified Kill Chain"]
    mitre-attack["MITRE ATT&CK and D3FEND"]
    diamond-model["Diamond Model of intrusion analysis"]
    iocs-pyramid-of-pain["Indicators, the Pyramid of Pain and intel sharing"]
    threat-intel-for-ir["Threat intelligence for responders: levels and F3EAD"]
  end
  subgraph investigative-reasoning["Investigative reasoning and hypotheses"]
    scientific-method-ir["The scientific method in an investigation: facts, inferences and assumptions"]
    hypothesis-formulation["Forming testable hypotheses"]
    competing-hypotheses["Analysis of Competing Hypotheses (ACH)"]
    cognitive-bias-ir["Cognitive biases and debiasing techniques"]
    evidence-pivoting["Pivoting, evidence gaps and absence of evidence"]
    confidence-language["Confidence levels and estimative language"]
  end
  subgraph threat-hunting["Threat hunting"]
    hunting-models["Hunting maturity, the hunting loop and TaHiTI"]
    peak-framework["PEAK: hypothesis-driven, baseline and model-assisted hunts"]
    hunting-techniques["Hunting techniques: stacking, long tail and beacon analysis"]
    hunt-to-detection["Turning hunts into detections"]
  end
  subgraph detection-triage["Detection and alert triage"]
    alert-triage["SIEM and EDR alert triage"]
    detection-rules["Detection rules: Sigma, YARA and Suricata"]
    phishing-analysis["Phishing and email analysis"]
  end
  subgraph evidence-handling["Evidence acquisition and handling"]
    order-of-volatility["Order of volatility"]
    chain-of-custody["Chain of custody and evidence integrity"]
    live-response["Live response and triage collection"]
    disk-imaging["Disk imaging and cloud snapshots"]
  end
  subgraph windows-forensics["Windows host artifacts"]
    windows-event-logs["Windows event logs and Sysmon"]
    execution-artifacts["Evidence of execution"]
    windows-persistence["Windows persistence mechanisms"]
    ntfs-artifacts["NTFS artifacts, timestamps and anti-forensics"]
    powershell-lolbins["PowerShell logging and living-off-the-land binaries"]
  end
  subgraph credentials-lateral["Credential abuse and lateral movement"]
    credential-attacks["Credential theft and Kerberos attacks"]
    lateral-movement["Lateral movement and its artifacts"]
    ad-compromise-response["Responding to Active Directory compromise"]
  end
  subgraph memory-forensics["Memory forensics"]
    memory-acquisition["Memory acquisition"]
    memory-analysis["Process analysis with Volatility"]
    code-injection["Code injection, hollowing and rootkits"]
  end
  subgraph network-forensics["Network forensics"]
    network-evidence["Network evidence sources"]
    pcap-zeek-analysis["PCAP and Zeek analysis"]
    c2-exfil-detection["Detecting C2 and data exfiltration"]
  end
  subgraph timeline-malware["Timelines and malware triage"]
    super-timeline["Super timeline analysis"]
    malware-triage["Malware triage for responders"]
  end
  subgraph linux-cloud-ir["Linux, cloud and identity incidents"]
    linux-forensics["Linux host investigation"]
    aws-cloud-ir["Cloud incident response in AWS"]
    m365-entra-ir["Microsoft 365 and Entra ID incidents"]
  end
  subgraph containment-recovery["Scoping, containment, eradication and recovery"]
    incident-scoping["Scoping an incident"]
    containment-strategies["Containment strategies"]
    eradication["Eradication"]
    recovery-validation["Recovery and validation"]
    ransomware-response["Ransomware response"]
    bec-response["Business email compromise response"]
  end
  subgraph communication-reporting["Communication, legal and reporting"]
    incident-communication["Incident communication"]
    legal-regulatory-thai["Legal and regulatory duties in Thailand: Cybersecurity Act and PDPA"]
    incident-report-writing["Writing the incident report"]
    lessons-learned["Lessons learned and post-incident review"]
  end
  subgraph case-studies["Incident case studies"]
    case-solarwinds["Case study: SolarWinds SUNBURST"]
    case-colonial-pipeline["Case study: Colonial Pipeline ransomware"]
    case-notpetya-maersk["Case study: NotPetya at Maersk"]
  end
  ir-terminology --> nist-ir-lifecycle
  nist-ir-lifecycle --> picerl-iso27035
  ir-terminology --> severity-prioritization
  nist-ir-lifecycle --> ir-plan-playbooks
  ir-plan-playbooks --> csirt-roles
  ir-plan-playbooks --> forensic-readiness
  csirt-roles --> tabletop-exercises
  ir-terminology --> kill-chains
  kill-chains --> mitre-attack
  kill-chains --> diamond-model
  mitre-attack --> iocs-pyramid-of-pain
  diamond-model --> threat-intel-for-ir
  iocs-pyramid-of-pain --> threat-intel-for-ir
  ir-terminology --> scientific-method-ir
  scientific-method-ir --> hypothesis-formulation
  mitre-attack --> hypothesis-formulation
  hypothesis-formulation --> competing-hypotheses
  competing-hypotheses --> cognitive-bias-ir
  hypothesis-formulation --> evidence-pivoting
  competing-hypotheses --> confidence-language
  hypothesis-formulation --> hunting-models
  hunting-models --> peak-framework
  peak-framework --> hunting-techniques
  hunting-techniques --> hunt-to-detection
  detection-rules --> hunt-to-detection
  severity-prioritization --> alert-triage
  scientific-method-ir --> alert-triage
  mitre-attack --> detection-rules
  alert-triage --> detection-rules
  alert-triage --> phishing-analysis
  forensic-readiness --> order-of-volatility
  order-of-volatility --> chain-of-custody
  order-of-volatility --> live-response
  chain-of-custody --> disk-imaging
  live-response --> windows-event-logs
  windows-event-logs --> execution-artifacts
  execution-artifacts --> windows-persistence
  disk-imaging --> ntfs-artifacts
  execution-artifacts --> ntfs-artifacts
  windows-event-logs --> powershell-lolbins
  windows-event-logs --> credential-attacks
  credential-attacks --> lateral-movement
  windows-persistence --> lateral-movement
  lateral-movement --> ad-compromise-response
  order-of-volatility --> memory-acquisition
  memory-acquisition --> memory-analysis
  execution-artifacts --> memory-analysis
  memory-analysis --> code-injection
  forensic-readiness --> network-evidence
  network-evidence --> pcap-zeek-analysis
  pcap-zeek-analysis --> c2-exfil-detection
  hunting-techniques --> c2-exfil-detection
  ntfs-artifacts --> super-timeline
  evidence-pivoting --> super-timeline
  iocs-pyramid-of-pain --> malware-triage
  execution-artifacts --> malware-triage
  live-response --> linux-forensics
  disk-imaging --> aws-cloud-ir
  network-evidence --> aws-cloud-ir
  phishing-analysis --> m365-entra-ir
  credential-attacks --> m365-entra-ir
  evidence-pivoting --> incident-scoping
  lateral-movement --> incident-scoping
  incident-scoping --> containment-strategies
  order-of-volatility --> containment-strategies
  containment-strategies --> eradication
  eradication --> recovery-validation
  containment-strategies --> ransomware-response
  ad-compromise-response --> ransomware-response
  m365-entra-ir --> bec-response
  containment-strategies --> bec-response
  csirt-roles --> incident-communication
  severity-prioritization --> legal-regulatory-thai
  incident-communication --> legal-regulatory-thai
  confidence-language --> incident-report-writing
  super-timeline --> incident-report-writing
  incident-report-writing --> lessons-learned
  recovery-validation --> lessons-learned
  threat-intel-for-ir --> case-solarwinds
  incident-scoping --> case-solarwinds
  ransomware-response --> case-colonial-pipeline
  ransomware-response --> case-notpetya-maersk
  recovery-validation --> case-notpetya-maersk
```
