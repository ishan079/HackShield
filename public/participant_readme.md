# HackShield CTF: Participant Guide

Welcome to HackShield CTF and the Siege of Oorja-Gaon.

Oorja-Gaon is a mountain settlement protected by old mesh relays,
a watchtower, and Oracle-7, a system that predicts danger. When the
settlement's records begin to change and the final Eclipse attack is
announced, you and your team must investigate the evidence, understand the
systems involved, and recover each challenge flag.

# Where to participate

Register at [site](https://hackshield.stciitphybrid.in/register) with required information and then sign in to join or create a team. Select a challenge from the CTFd board.

# Board overview

The CTF is divided into five stages of the campaign:

| Stage | Story | Main subjects |
|---|---|---|
| 1. First Signals | Strange activity appears on the old relay network | Crypto, networking, forensics, and binary basics |
| 2. The Gates Strain | Bastion-01 and village supply systems come under pressure | Web, pwn, OSINT, and network traffic |
| 3. Oracle Speaks Wrong | Oracle-7 begins producing unreliable decisions | AI-security analysis and model behaviour |
| 4. The Buried Record | The official story conflicts with recovered evidence | OSINT, Git, disk and memory forensics |
| 5. Eclipse | The final blackout and record purge draws near | Web, crypto, reversing, pwn, and evidence analysis |

The challenge catalogue includes web security, cryptography, forensics,
OSINT, reverse engineering, steganography, pwn, networking, Git, scripting,
and AI-security topics.

Every flag is connected to the campaign's fictional story, but challenges
are independent: you do not need to solve them in chapter or numerical order.

# Challenge types

## Static challenges

Static challenges provide a downloadable file or archive through CTFd. It may
be a PCAP, image, document, repository, ELF binary, disk artifact, or ZIP
package.

Download the attachment, keep a local copy, and use your own analysis tools.
Do not upload player artifacts to public sites or share them outside the
event.

## Live-service challenges

Some challenges provide a web address or TCP host and port. They are running
instances of an intentionally vulnerable service, but they are isolated from
the CTF platform and from other teams.

- Interact only with the address shown in the challenge.
- Do not attempt to access CTFd infrastructure or the challenge host from inside a service.
- Do not scan unrelated ports or systems.
- Do not attack the CTF platform, organiser infrastructure, or other teams.
- Stop when you recover the designated challenge flag.

# Recommended tools

The exact tool is not fixed. Common choices include:

| Task | Examples |
|---|---|
| Web | Browser developer tools, Burp or ZAP, curl |
| Crypto | Python, OpenSSL, CyberChef, Sympy |
| Forensics | `file`, `strings`, `binwalk`, `exiftool`, Wireshark, Volatility |
| Reverse engineering | Ghidra, Cutter, radare2, `objdump`, `gdb` |
| Pwn | GDB/pwndbg, pwntools, Python, a Linux analysis environment |
| OSINT | Offline evidence, a text editor, browser, spreadsheets |
| Git | `git`, a terminal, and a repository viewer |
| Scripting | Python, Bash, Node.js, Go |

You may use AI assistants, coding tools, and scripts unless the event rules
state otherwise. The challenge should still require you to inspect evidence,
choose an approach, test the result, and submit the real flag.

# Submitting flags

Submit the complete flag exactly as shown by the challenge mechanism. If the
platform or prompt gives a flag format, follow it carefully.

Flags are normally formatted as:

```text
HS{example_flag_text}
```

Do not share flags or full solutions with teams outside your own team.
Hints should be used according to the CTFd hint and penalty rules.

# Suggested approach

1. Read the full challenge description and identify the category and objective.
2. Inspect all supplied files, links, or endpoints.
3. Record useful observations and remove unrelated distractions.
4. Form a small hypothesis and test it.
5. Automate repeated analysis only after understanding the underlying data.
6. Verify the flag format, then submit it in CTFd.

If a challenge is difficult, move to another category and return later. All
challenges are available from the beginning, and completing any of them does
not require earlier stages.

# Rules and scope

- All these given rules will be enforced strictly even if not read by the participant.
- All the teams, solo or more than one person, will be treated as one team in every scenario.
- Only use techniques that solve the designated challenge.
- Do not share organiser accounts, private keys, flags, or hidden solutions.
- Do not modify challenge infrastructure or upload malicious tooling to live services.
- Do not brute-force CTFd, accounts, the scoreboard, or unrelated infrastructure.
- Do not impersonate organisers or attempt to disrupt the event.
- Do not use real people, public accounts, or external websites as a required solve path unless the challenge explicitly asks for it.
- In any scenario, if a solution is leaked on any social media platform will be treated as a breach of the rules and will result in disqualification as well as taking down of the social media post in good will under unfair means.

Report service outages or unclear instructions through the organiser support channel listed in CTFd.

# Story and learning goal

The narrative connects investigation paths across Oorja-Gaon, but the story
is optional flavour: understanding the fiction is not a substitute for
solving the technical challenge.

The goal is to learn by observing, reasoning, experimenting, and reproducing
an intended solution. Good solving means understanding *why* the answer works,
not merely finding a string that happens to match.
