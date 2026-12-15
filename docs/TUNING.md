# Local deterministic bot study

Run with npm run tune. Same seed sequence in each group, (17 + trial) × RNG_GOLDEN modulo 2^64. Modes 0 to 3 are Clear Skies, Nebula, Solar Wind and Supernova. Four rates 10% and 18%, periods 24 and 96, bonus 500, collapse divisor 2.

Random uses a reproducible uniform choice. Corner and greedy break ties left, up, right, down. Smart averages ordinary spawn outcomes one ply ahead using space, pair and corner heuristics. It rounds the expected position to 8-point bands while building to 128, then 24-point bands before adding exact merge points, so small differences are ties. It ignores scheduled events in its forecast. Depth-two expectimax uses exact history-dependent spawns and cached evaluations. Rates are percentages. Quantiles use nearest rank. Spread is score p90/p10. No early banking in this first table.

|Mode|Bot|N|128+|256+|512+|1024+|Collapse|Crash <40|Moves p50|p90|Score p10|p50|p90|Spread|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|0|random|1000|55.8|7.9|0.1|0.0|100.0|0.0|114|163|268|526|846|3.16|
|0|corner|1000|84.6|47.4|2.5|0.0|100.0|0.0|198|297|452|1030|1772|3.92|
|0|greedy|1000|96.3|62.8|14.2|0.0|100.0|0.0|255|394|762|1500|3018|3.96|
|0|smart|1000|99.5|77.5|25.2|0.9|100.0|0.0|292|463|904|1744|3528|3.90|
|0|expectimax|120|100.0|100.0|100.0|98.3|58.3|0.0|1968|2048|8692|18888|47120|5.42|
|1|random|1000|53.3|7.4|0.0|0.0|100.0|0.1|105|151|252|494|790|3.13|
|1|corner|1000|75.6|37.6|2.1|0.0|100.0|0.3|165|270|338|856|1680|4.97|
|1|greedy|1000|94.5|61.5|14.8|0.1|100.0|0.0|231|379|700|1410|3046|4.35|
|1|smart|1000|99.5|77.6|23.7|0.5|100.0|0.0|271|427|868|1686|3438|3.96|
|1|expectimax|120|100.0|100.0|100.0|99.2|60.8|0.0|1811|2048|9602|18472|49216|5.13|
|2|random|1000|54.6|7.2|0.0|0.0|100.0|0.0|110|155|268|516|810|3.02|
|2|corner|1000|83.8|45.0|2.8|0.0|100.0|0.1|188|291|438|976|1812|4.14|
|2|greedy|1000|94.5|59.7|11.6|0.0|100.0|0.0|235|352|726|1412|2762|3.80|
|2|smart|1000|99.1|77.5|21.9|0.4|100.0|0.0|277|427|868|1724|3410|3.93|
|2|expectimax|120|100.0|100.0|100.0|98.3|56.7|0.0|1931|2048|8740|19204|48268|5.52|
|3|random|1000|57.4|8.4|0.0|0.0|100.0|0.1|119|168|278|542|880|3.17|
|3|corner|1000|88.6|57.4|2.4|0.0|100.0|0.0|230|322|530|1312|1960|3.70|
|3|greedy|1000|96.6|69.8|18.8|0.3|100.0|0.0|273|428|778|1620|3208|4.12|
|3|smart|1000|99.7|80.1|28.0|0.4|100.0|0.0|300|472|906|1778|3588|3.96|
|3|expectimax|120|100.0|100.0|100.0|97.5|46.7|0.0|2048|2048|9344|39452|46964|5.03|

## Smart banking

First qualifying move per policy. Tight means two or fewer empty cells after reaching 256. Collapse takes precedence on a terminal move.

|Mode|Policy|Mean final|512+ %|Collapse %|
|---|---|---|---|---|
|0|never|2019.4|25.2|100.0|
|0|512|2390.5|25.2|74.8|
|0|tight 256|2178.7|0.4|22.5|
|0|150|1638.1|0.0|1.4|
|0|40|285.1|0.0|0.0|
|1|never|1924.8|23.7|100.0|
|1|512|2288.9|23.7|76.3|
|1|tight 256|2123.1|0.3|22.4|
|1|150|1740.4|0.0|4.3|
|1|40|307.4|0.0|0.0|
|2|never|1920.5|21.9|100.0|
|2|512|2258.1|21.9|78.1|
|2|tight 256|2124.4|0.1|22.5|
|2|150|1688.7|0.0|4.5|
|2|40|296.1|0.0|0.0|
|3|never|2071.1|28.0|100.0|
|3|512|2495.4|28.0|72.0|
|3|tight 256|2254.7|1.0|19.9|
|3|150|1628.5|0.0|1.8|
|3|40|285.1|0.0|0.0|
