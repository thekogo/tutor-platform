# Cyber Security Incident Response: outline and research notes

The graph source is [graph.yaml](graph.yaml) (16 Topics, 62 Concepts, 83 Prerequisites). The rendered map is [graph.md](graph.md).
The rules for writing Lessons and Questions are in [authoring-brief.md](authoring-brief.md). Researched 2026-12-19.

## Goal and format

No single exam. The Course prepares a Learner to work as an incident responder or DFIR analyst:

1. run an incident through its whole lifecycle, from preparation to lessons learned;
2. reason about evidence with explicit, testable hypotheses, not hunches;
3. know the frameworks, artifacts and attacker techniques that GCIH, GCFA, ECIH and BTL1 expect.

The platform marks multiple choice only, so judgement is trained through five Question Formats: concept-check, scenario-decision,
artifact-analysis (a log line, event, command or packet to interpret), hypothesis-reasoning and prioritization.

## What the research found

### Certifications and courses (used for structure only)

| Source | Level | What it covers | Used for Topics |
|---|---|---|---|
| SANS SEC504 / GIAC GCIH | entry to mid | incident handling process, attacker techniques (recon, password, web, network, persistence), 106 Q / 4 h / 69% | 1, 6, 9, 14 |
| SANS FOR508 / GIAC GCFA | advanced | IR + threat hunting, credential abuse, lateral movement, WMI/PowerShell, memory forensics, timelines, NTFS, anti-forensics, enterprise response | 5, 8-12 |
| EC-Council ECIH v3 (212-89) | entry | IH&R process, malware, email, web app, network, cloud and insider incidents, 100 Q / 3 h | 1, 2, 13, 14 |
| Security Blue Team BTL1 | entry, practical | phishing analysis, threat intel, digital forensics, SIEM, IR; 24 h practical exam | 3, 6, 7 |
| SANS FOR572 / FOR610 (not core) | specialist | network forensics, malware reversing | 11, 12 (triage depth only) |

### Process frameworks

- **NIST SP 800-61 Rev. 3** (April 2025) replaced the Rev. 2 four-phase lifecycle (Preparation; Detection and Analysis;
  Containment, Eradication and Recovery; Post-Incident Activity) with a CSF 2.0 Community Profile: IR spans Govern, Identify,
  Protect (preparation), Detect, Respond, Recover, with lessons learned feeding every Function. Most courses and job interviews still
  use the four phases, so the Course teaches both and the mapping.
- **SANS PICERL**: Preparation, Identification, Containment, Eradication, Recovery, Lessons learned.
- **ISO/IEC 27035**: plan and prepare, detect and report, assess and decide, respond, learn lessons.
- **CISA Federal IR and Vulnerability Response Playbooks** (2021, rev. 2024): decision trees and checklists; the model for Topic 2.
- **RFC 3227** (order of volatility) and **ISO/IEC 27037** (evidence identification, collection, preservation): Topic 7.

### Adversary and intelligence models

Lockheed Martin Cyber Kill Chain, Unified Kill Chain, MITRE ATT&CK (+ D3FEND), Diamond Model, Pyramid of Pain, F3EAD
(Find, Fix, Finish, Exploit, Analyze, Disseminate, from "Intelligence-Driven Incident Response"), STIX/TAXII, TLP 2.0.

### Hypotheses and reasoning (Topic 4, weighted high on purpose)

What separates a good responder from a tool operator is how they reason. The Course teaches it as a toolkit:

1. **Scientific method**: observation → investigative question → hypothesis → test → conclusion. Label every statement as a fact
   (observed), an inference (derived) or an assumption (believed, untested).
2. **Testable hypotheses**: a good hypothesis names what evidence would *refute* it. PEAK's **ABLE** model gives the shape:
   Actor, Behavior, Location, Evidence. Example: "If an actor used Kerberoasting (behavior) against the finance domain (location),
   DC Security logs will show 4769 requests with RC4 encryption for service accounts from one workstation (evidence)."
3. **Analysis of Competing Hypotheses (ACH)** (Heuer, CIA 1999; applied to IR by Lemay): list every reasonable hypothesis, score
   each piece of evidence against all of them, keep the hypothesis with the least inconsistent evidence, and look for
   *diagnostic* evidence (evidence that fits one hypothesis and not the others).
4. **Cognitive biases**: confirmation bias, anchoring on the first alert, availability ("it's always ransomware"), belief perseverance,
   sunk cost. Countermeasures: key assumptions check, devil's advocate, peer review, writing the refutation test first.
5. **Absence of evidence**: "no 4688 events" only means "no execution" if process auditing was on. Check coverage before concluding.
6. **Confidence language**: high / moderate / low confidence and estimative words ("likely", "almost certainly") in reports.

### Threat hunting

Hunting Maturity Model (HM0-HM4), the Sqrrl hunting loop (2015), TaHiTI (Dutch financial sector, 2018) and **PEAK** (Splunk SURGe:
Prepare, Execute, Act; hypothesis-driven, baseline and model-assisted hunts). Techniques: stacking, long tail, clustering, beacon
detection. A finished hunt becomes a detection rule or a documented null result.

### Thai legal context (Topic 15)

- **Cybersecurity Act B.E. 2562 (2019)**: NCSA (สกมช.), ThaiCERT, Critical Information Infrastructure (CII) duties, three threat levels
  (ไม่ร้ายแรง / ร้ายแรง / วิกฤติ). *The section numbers and reporting duties must be checked against the Royal Gazette text before
  the Lesson is written.*
- **PDPA B.E. 2562** s.37(4) and the PDPC Notification of 15 Dec 2022: notify the PDPC without undue delay and, where feasible,
  within 72 hours of becoming aware, unless the breach poses no risk (a documented risk assessment is required). Notify data subjects
  when the risk is high. Processors must report to the controller within 72 hours. A 2024 PDPC order fined a company THB 3 million for
  missing the 72-hour notice (PwC Thailand).

## Topics (in suggested order, ~12 weeks at ~6 h/week)

| # | Topic | Concepts | Weight |
|---|---|---|---|
| 1 | IR foundations and lifecycle models | terminology, NIST r2 → r3, PICERL / ISO 27035, severity | 1.5 |
| 2 | Preparation and the IR program | plan / playbooks, CSIRT roles, forensic readiness, tabletops + metrics | 1.0 |
| 3 | Adversary models and frameworks | kill chains, ATT&CK + D3FEND, Diamond, Pyramid of Pain, intel + F3EAD | 1.25 |
| 4 | Investigative reasoning and hypotheses | scientific method, testable hypotheses, ACH, biases, pivoting + absence of evidence, confidence | 1.5 |
| 5 | Threat hunting | maturity + loop + TaHiTI, PEAK, techniques, hunt → detection | 1.0 |
| 6 | Detection and alert triage | alert triage, Sigma / YARA / Suricata, phishing analysis | 1.25 |
| 7 | Evidence acquisition and handling | order of volatility, chain of custody, live response, imaging | 1.25 |
| 8 | Windows host artifacts | event logs + Sysmon, execution, persistence, NTFS + anti-forensics, PowerShell + LOLBins | 1.5 |
| 9 | Credential abuse and lateral movement | credential + Kerberos attacks, lateral movement, AD compromise | 1.5 |
| 10 | Memory forensics | acquisition, Volatility process analysis, injection + rootkits | 1.0 |
| 11 | Network forensics | evidence sources, PCAP + Zeek, C2 + exfiltration | 1.0 |
| 12 | Timelines and malware triage | super timelines, malware triage | 1.0 |
| 13 | Linux, cloud and identity incidents | Linux host, AWS, M365 / Entra ID | 1.0 |
| 14 | Scoping, containment, eradication and recovery | scoping, containment, eradication, recovery, ransomware, BEC | 1.5 |
| 15 | Communication, legal and reporting | communication, Thai law, report writing, lessons learned | 1.0 |
| 16 | Incident case studies | SolarWinds SUNBURST, Colonial Pipeline, NotPetya at Maersk | 0.5 |

Suggested pacing: Topics 1-4 (weeks 1-3; Topic 4 is the thread that runs through every later Topic), 5-7 (weeks 4-5),
8-10 (weeks 6-8, the GCFA core), 11-13 (weeks 9-10), 14-16 (weeks 11-12).

## Investigation method (used by every scenario Lesson)

1. **Triage**: what was observed, how reliable is the source, what is the severity, who must know now?
2. **Questions**: write the investigative questions (initial access? what ran? which accounts? how far? data touched?).
3. **Hypotheses**: at least two competing ones, each with the evidence that would confirm and refute it.
4. **Collect** in order of volatility, with chain of custody.
5. **Test and pivot**: run the tests, update the hypothesis matrix, pivot on new indicators, sweep the estate to scope.
6. **Act**: contain in a coordinated move once scope is known (or immediately if impact is growing), then eradicate and recover.
7. **Report**: timeline, findings with confidence, root cause, recommendations, lessons learned.

## Lab practice to pair with the Course (not in the platform)

The platform marks multiple choice, so hands-on work happens outside it. Free options a Learner can pair with Topics 6-13:
Blue Team Labs Online and CyberDefenders (investigation challenges), the Splunk Boss of the SOC datasets, Volatility sample memory
images, Velociraptor and KAPE in a home lab, and Atomic Red Team to generate artifacts to look for.
