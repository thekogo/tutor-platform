# CCNA (200-301 v2.0) with Packet Tracer labs — knowledge graph

Generated from `content/ccna/graph.yaml` by `scripts/graph_check.py`. Do not edit by hand.

```mermaid
flowchart LR
  subgraph lab-foundations["Lab foundations: Packet Tracer and the IOS CLI"]
    packet-tracer-ios-basics["Packet Tracer and IOS CLI basics"]
    troubleshooting-toolkit["Troubleshooting toolkit: show, ping, extended ping, traceroute, packet capture"]
  end
  subgraph physical-and-virtual["Physical, wireless and virtual infrastructure"]
    interface-cable-issues["Cabling and interface issues: copper, fiber, duplex, speed, errors"]
    virtualization-containers["Hypervisors, virtual machines and containers"]
    wireless-principles["Wireless principles: bands, channels, RF, interference and security"]
  end
  subgraph ip-addressing["IPv4, IPv6, DHCP and client connectivity"]
    ipv4-subnetting["IPv4 addressing, subnetting and VLSM"]
    ipv6-addressing["IPv6 addressing, prefix sizing and modified EUI-64"]
    dhcpv4["DHCPv4 server, relay and client on IOS"]
    client-connectivity["Troubleshooting wired and wireless client connectivity"]
  end
  subgraph switching-access["Switching, VLANs and trunks"]
    switching-concepts["Ethernet switching: MAC learning, forwarding and flooding"]
    vlans-edge-ports["VLANs and edge-host access ports (data, voice, PoE)"]
    trunking-8021q["802.1Q trunks, native VLAN and DTP"]
    inter-vlan-routing["Inter-VLAN routing: router-on-a-stick, SVIs and routed ports"]
    cdp-lldp["CDP and LLDP for validating documentation"]
  end
  subgraph switching-redundancy["EtherChannel and spanning tree"]
    etherchannel-lacp["EtherChannel with LACP (Layer 2 and Layer 3)"]
    stp-fundamentals["Spanning tree fundamentals: root election, port roles and costs"]
    rapid-pvst["Rapid PVST+ configuration, roles, states and PortFast"]
    stp-guards["BPDU guard, root guard and loop guard"]
  end
  subgraph ip-routing["IP routing"]
    routing-table["Reading the routing table: longest match, AD and metric"]
    static-routing["IPv4 and IPv6 static routing: default, network, host and floating"]
    ospfv2-single-area["Single-area OSPFv2: neighbors, router ID and cost"]
    ospf-network-types["OSPF network types and DR/BDR election"]
    ospfv3["OSPFv3 for IPv6"]
    fhrp["First hop redundancy: HSRP and VRRP"]
  end
  subgraph network-services["Management, file transfer, NAT and DNS"]
    device-access-aaa["Secure device access: local users, SSH and AAA (TACACS+, RADIUS)"]
    secure-file-transfer["Managing configs and IOS images with SCP and SFTP"]
    nat-pat["NAT and PAT on IOS XE routers"]
    dns-records["DNS records and diagnosing name resolution"]
  end
  subgraph network-security["ACLs, Layer 2 security and VPNs"]
    acl-standard["Standard IPv4 ACLs, wildcard masks and placement"]
    acl-extended["Extended and named IPv4 ACLs"]
    port-security-storm-control["Port security and storm control"]
    dhcp-snooping-dai["DHCP snooping, dynamic ARP inspection and RA guard"]
    ipsec-vpns["IPsec site-to-site and remote-access VPNs"]
  end
  subgraph operations-ai["AI, operations and management"]
    syslog["Syslog messages, severity levels and facilities"]
    snmp["SNMP in network operations"]
    management-approaches["Network management approaches: device, cloud, controller, automation, IaC"]
    ansible["Using Ansible to run commands on network devices"]
    agentic-ai-prompts["Agentic AI and prompting generative AI for network operations"]
  end
  packet-tracer-ios-basics --> troubleshooting-toolkit
  troubleshooting-toolkit --> interface-cable-issues
  packet-tracer-ios-basics --> virtualization-containers
  interface-cable-issues --> wireless-principles
  packet-tracer-ios-basics --> ipv4-subnetting
  ipv4-subnetting --> ipv6-addressing
  ipv4-subnetting --> dhcpv4
  dhcpv4 --> client-connectivity
  ipv6-addressing --> client-connectivity
  wireless-principles --> client-connectivity
  troubleshooting-toolkit --> switching-concepts
  switching-concepts --> vlans-edge-ports
  vlans-edge-ports --> trunking-8021q
  trunking-8021q --> inter-vlan-routing
  ipv4-subnetting --> inter-vlan-routing
  switching-concepts --> cdp-lldp
  trunking-8021q --> etherchannel-lacp
  inter-vlan-routing --> etherchannel-lacp
  switching-concepts --> stp-fundamentals
  vlans-edge-ports --> stp-fundamentals
  stp-fundamentals --> rapid-pvst
  rapid-pvst --> stp-guards
  ipv4-subnetting --> routing-table
  ipv6-addressing --> routing-table
  routing-table --> static-routing
  routing-table --> ospfv2-single-area
  ospfv2-single-area --> ospf-network-types
  ospf-network-types --> ospfv3
  static-routing --> ospfv3
  inter-vlan-routing --> fhrp
  routing-table --> fhrp
  packet-tracer-ios-basics --> device-access-aaa
  device-access-aaa --> secure-file-transfer
  static-routing --> nat-pat
  client-connectivity --> dns-records
  ipv4-subnetting --> acl-standard
  static-routing --> acl-standard
  acl-standard --> acl-extended
  vlans-edge-ports --> port-security-storm-control
  dhcpv4 --> dhcp-snooping-dai
  port-security-storm-control --> dhcp-snooping-dai
  ipv6-addressing --> dhcp-snooping-dai
  nat-pat --> ipsec-vpns
  acl-extended --> ipsec-vpns
  troubleshooting-toolkit --> syslog
  syslog --> snmp
  packet-tracer-ios-basics --> management-approaches
  management-approaches --> ansible
  device-access-aaa --> ansible
  management-approaches --> agentic-ai-prompts
  syslog --> agentic-ai-prompts
```
