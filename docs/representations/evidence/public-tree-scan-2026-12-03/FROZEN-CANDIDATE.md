# M4 source-text check on the frozen candidate

The scan checked the changed text in candidate `57924d9aa244b4eb52d558a56f4c4ce0ba97c6bd`, Git tree `366b7596a391fafdb642b68c89e51133ee34c33f`, against [the earlier full-tree scan](README.md). It found **zero exact normalized matches of 20 consecutive tokens or more** in the changed text. Each of the same 1,597 readable EPUBs matched its recorded SHA-256 before comparison. The scanner compared 180 text units with 158,318 EPUB member streams containing 390,415,579 normalized tokens.

| Tree coverage since `59adf03a9` | Files or units |
| --- | ---: |
| Added paths | 88 |
| Modified paths | 88 |
| Changed normalized text units | 180 |
| Excluded image, media or font paths | 28 |
| Other omissions | 0 |

Fifty earlier normalized spans remain across six paths. These paths are byte-identical to the baseline and fetched remote tree. The earlier receipt identifies these as numbers, catalogue or navigation material, and canonical titles. The substantive overlaps addressed in the remediation had no matches in the frozen changed text.

The cutoff and extraction rules match the baseline. Image text, unreadable archives, sources outside the held EPUB corpus, untracked content, and commits outside this comparison remain outside the result. The checked Git ref is pinned. Later changes need their own comparison before carrying this result forward. The local machine result is `.local/public-tree-scan/combined-57924d9a/result.json`, SHA-256 `559ada82f912cf4e8f441711e590d9b80cd4eac63e735dc18c161bf7d76c5883`.

## Combined build comparison

At `089f15c658d58d803fb89a1537abf648d02be170`, the incremental comparison covered 311 changed normalized units against 158,318 member streams from the same 1,597 readable EPUBs. It found zero exact 20-token matches. The local machine result is `.local/public-tree-scan/combined-089f15c65/result.json`. The same extraction limits apply.

A later run at `253106dc87c41b3696c39a4c369a8b7db2bbb4c0` compared 359 changed text units with the same 158,318 EPUB member streams. It found zero matches at the same cutoff. Its machine result is `.local/public-tree-scan/combined-253106dc8/result.json`.

## December 3 release candidate

At `36915be7287cdde40fc0d81cec8403536c71a570`, the scanner compared 414 changed normalized text units since `59adf03a9` with 158,318 member streams from 1,597 held EPUBs. It found zero exact matches of 20 or more consecutive tokens. The earlier full-tree baseline and the exclusions above still apply. The local result is `.local/public-tree-scan/freeze-36915be72/result.json`, SHA-256 `49d5133f881f72897ee6667950a7fafeca1433c75b56bd4db6c817cc8ac0fc16`.

After the harvest appraisal UI correction, the comparison at `3c671239c1b9eec2b37045ad4f3f129664532de3` covered 421 changed normalized units against 158,318 member streams from the same 1,597 EPUBs. It found zero matches at the 20-token cutoff. Local result `.local/public-tree-scan/final-3c671239c/result.json`, SHA-256 `40149c278734ecea5907bc40a28b051e3711acc66b3a1b349dac3bcad9fef123`.

The integrated Atlas server correction at `52868dfa2120653d8a7c104699425d4909f1d348` passed the same comparison. It covered 453 changed text units and found zero exact 20-token matches across 158,318 streams in 1,597 EPUBs. Its local result is `.local/public-tree-scan/adopted-52868dfa2/result.json`, SHA-256 `96c18573dc76c60ff9c148fa2d8323d692f0686d5ebd56ecd04eab063085fab2`.
