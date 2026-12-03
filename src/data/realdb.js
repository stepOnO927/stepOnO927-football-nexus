// 真实球员年代版本数据库（仅限 1995 年及以后的赛季版本）
// 重要说明：球员身份/赛季/俱乐部信息由开发者依据既有足球知识整理，第一阶段尚未逐条与外部权威资料核对，
// 因此每条记录 verified=false，界面会显示“资料待核对”。六项数值均为【游戏设计数值】，不是真实统计数据。
// 格式: key|中文名|Latin|国籍|出生年|赛季年份|该赛季俱乐部|主位置|副位置|六维(门将为扑救,反应,手控,站位,出击,开球)|独家技能
(function (NX) {
  'use strict';
  const RAW = `
valdes|维克托·巴尔德斯|Víctor Valdés|ESP|1982|2009|BAR|GK|-|84,86,80,83,79,82|
puyol|普约尔|Carles Puyol|ESP|1978|2009|BAR|CB|RB|74,52,66,62,90,84|puyol_iron
pique|皮克|Gerard Piqué|ESP|1987|2009|BAR|CB|-|62,50,72,64,83,80|
abidal|阿比达尔|Éric Abidal|FRA|1979|2009|BAR|LB|CB|80,42,68,68,82,80|
alves|达尼·阿尔维斯|Dani Alves|BRA|1983|2009|BAR|RB|RM|88,66,82,82,78,72|
marquez|马克斯|Rafael Márquez|MEX|1979|2009|BAR|CB|CDM|60,58,78,66,81,76|
xavi09|哈维|Xavi|ESP|1980|2009|BAR|CM|CAM|68,70,93,86,66,64|xavi_net
iniesta09|伊涅斯塔|Andrés Iniesta|ESP|1984|2009|BAR|CM|LW|78,74,88,91,60,62|iniesta_tight
busquets09|布斯克茨|Sergio Busquets|ESP|1988|2009|BAR|CDM|CM|58,52,80,74,80,74|busquets_wall
toure09|亚亚·图雷|Yaya Touré|CIV|1983|2009|BAR|CDM|CM|76,72,80,78,78,86|
keita09|凯塔|Seydou Keita|MLI|1980|2009|BAR|CM|-|72,68,76,74,74,76|
messi09|梅西|Lionel Messi|ARG|1987|2009|BAR|RW|CF|93,88,85,96,30,62|messi_god
etoo09|埃托奥|Samuel Eto'o|CMR|1981|2009|BAR|ST|-|90,89,74,86,40,76|
henry09|亨利|Thierry Henry|FRA|1977|2009|BAR|LW|ST|84,86,80,86,36,74|henry_king
hleb|赫莱布|Alexander Hleb|BLR|1981|2009|BAR|CAM|RW|78,70,80,84,40,62|
bojan|博扬|Bojan Krkić|ESP|1990|2009|BAR|ST|-|80,74,68,80,28,58|
pinto|平托|José Manuel Pinto|ESP|1975|2009|BAR|GK|-|74,74,72,74,70,70|
navas|纳瓦斯|Keylor Navas|CRC|1986|2017|RMA|GK|-|86,88,80,82,78,74|
carvajal|卡瓦哈尔|Dani Carvajal|ESP|1992|2017|RMA|RB|-|84,60,78,80,80,78|
ramos17|拉莫斯|Sergio Ramos|ESP|1986|2017|RMA|CB|-|74,68,74,70,89,86|
varane|瓦拉内|Raphaël Varane|FRA|1993|2017|RMA|CB|-|82,48,64,66,86,82|
marcelo|马塞洛|Marcelo|BRA|1988|2017|RMA|LB|LM|82,72,84,88,76,76|
casemiro17|卡塞米罗|Casemiro|BRA|1992|2017|RMA|CDM|-|62,70,74,70,86,88|
modric17|莫德里奇|Luka Modrić|CRO|1985|2017|RMA|CM|CAM|74,76,90,90,72,66|modric_metro
kroos17|克罗斯|Toni Kroos|GER|1990|2017|RMA|CM|-|56,80,91,82,70,70|
isco|伊斯科|Isco|ESP|1992|2017|RMA|CAM|LW|70,76,84,90,50,62|
asensio|阿森西奥|Marco Asensio|ESP|1996|2017|RMA|RW|CAM|82,80,78,84,40,62|
bale|贝尔|Gareth Bale|WAL|1989|2017|RMA|RW|-|93,86,80,85,50,80|
benzema17|本泽马|Karim Benzema|FRA|1987|2017|RMA|ST|CF|78,85,82,86,40,78|
cr17|C罗|Cristiano Ronaldo|POR|1985|2017|RMA|ST|LW|88,94,80,88,35,80|cr_box
nacho|纳乔|Nacho|ESP|1990|2017|RMA|CB|LB|70,48,66,66,80,76|
vazquez|巴斯克斯|Lucas Vázquez|ESP|1991|2017|RMA|RM|RB|82,70,78,80,56,68|
dida|迪达|Dida|BRA|1973|2007|MIL|GK|-|84,82,78,80,72,74|
cafu|卡福|Cafu|BRA|1970|2007|MIL|RB|-|76,58,74,76,76,72|
nesta07|内斯塔|Alessandro Nesta|ITA|1976|2007|MIL|CB|-|74,40,66,64,92,80|
maldini07|马尔蒂尼|Paolo Maldini|ITA|1968|2007|MIL|CB|LB|62,46,70,64,88,74|maldini_line
jankulovski|扬库洛夫斯基|Marek Jankulovski|CZE|1977|2007|MIL|LB|-|78,66,74,74,76,74|
gattuso07|加图索|Gennaro Gattuso|ITA|1978|2007|MIL|CDM|CM|70,54,72,68,84,84|gattuso_press
pirlo07|皮尔洛|Andrea Pirlo|ITA|1979|2007|MIL|CM|CDM|60,78,94,84,64,62|pirlo_long
seedorf07|西多夫|Clarence Seedorf|NED|1976|2007|MIL|CM|CAM|72,80,86,84,66,78|
ambrosini|安布罗西尼|Massimo Ambrosini|ITA|1977|2007|MIL|CDM|-|64,62,72,66,80,82|
kaka07|卡卡|Kaká|BRA|1982|2007|MIL|CAM|CF|90,88,86,91,40,74|kaka_rush
inzaghi07|因扎吉|Filippo Inzaghi|ITA|1973|2007|MIL|ST|-|74,87,62,72,26,62|
gilardino|吉拉迪诺|Alberto Gilardino|ITA|1982|2007|MIL|ST|-|74,82,62,72,30,74|
oddo|奥多|Massimo Oddo|ITA|1976|2007|MIL|RB|-|74,60,76,70,76,70|
kaladze|卡拉泽|Kakha Kaladze|GEO|1978|2007|MIL|CB|LB|70,50,64,62,82,80|
vds|范德萨|Edwin van der Sar|NED|1970|2008|MUN|GK|-|84,84,86,88,76,84|vds_cmd
ferdinand|费迪南德|Rio Ferdinand|ENG|1978|2008|MUN|CB|-|78,48,72,70,89,82|
vidic|维迪奇|Nemanja Vidić|SRB|1981|2008|MUN|CB|-|66,50,58,56,90,88|
evra08|埃弗拉|Patrice Evra|FRA|1981|2008|MUN|LB|-|84,58,76,78,80,76|
brown|布朗|Wes Brown|ENG|1979|2008|MUN|RB|CB|72,46,68,64,80,78|
scholes|斯科尔斯|Paul Scholes|ENG|1974|2008|MUN|CM|-|62,84,90,80,66,70|
carrick|卡里克|Michael Carrick|ENG|1981|2008|MUN|CDM|CM|62,68,86,76,78,74|
giggs08|吉格斯|Ryan Giggs|WAL|1973|2008|MUN|LM|CM|78,74,84,84,40,64|
cr08|C罗|Cristiano Ronaldo|POR|1985|2008|MUN|RW|ST|93,91,80,92,36,80|cr_box
rooney08|鲁尼|Wayne Rooney|ENG|1985|2008|MUN|ST|CF|82,86,82,84,52,82|
tevez08|特维斯|Carlos Tevez|ARG|1984|2008|MUN|ST|CF|82,84,76,86,50,82|
nani|纳尼|Nani|POR|1986|2008|MUN|LW|RW|88,74,74,84,30,64|
park|朴智星|Park Ji-sung|KOR|1981|2008|MUN|RM|CM|82,66,74,76,70,76|
hargreaves|哈格里夫斯|Owen Hargreaves|ENG|1981|2008|MUN|CDM|RB|72,62,76,72,80,76|
anderson|安德森|Anderson|BRA|1988|2008|MUN|CM|-|72,64,74,76,66,72|
lehmann|莱曼|Jens Lehmann|GER|1969|2004|ARS|GK|-|82,84,78,82,80,74|
lauren|劳伦|Lauren|CMR|1977|2004|ARS|RB|-|78,56,72,72,80,78|
campbell|坎贝尔|Sol Campbell|ENG|1974|2004|ARS|CB|-|74,46,62,60,89,88|
ktoure|科洛·图雷|Kolo Touré|CIV|1981|2004|ARS|CB|-|82,44,62,64,84,82|
acole04|阿什利·科尔|Ashley Cole|ENG|1980|2004|ARS|LB|-|88,56,76,80,82,70|
vieira|维埃拉|Patrick Vieira|FRA|1976|2004|ARS|CDM|CM|76,70,80,80,86,90|
gilberto|吉尔伯托·席尔瓦|Gilberto Silva|BRA|1976|2004|ARS|CDM|-|62,56,74,66,84,80|
pires|皮雷|Robert Pirès|FRA|1973|2004|ARS|LM|CAM|80,82,86,86,40,64|
ljungberg|永贝里|Freddie Ljungberg|SWE|1977|2004|ARS|RM|-|82,76,76,80,46,66|
bergkamp|博格坎普|Dennis Bergkamp|NED|1969|2004|ARS|CF|CAM|64,84,90,88,30,70|
henry04|亨利|Thierry Henry|FRA|1977|2004|ARS|ST|LW|95,92,84,92,36,78|henry_king
reyes|雷耶斯|José Antonio Reyes|ESP|1983|2004|ARS|LW|ST|86,76,74,82,30,62|
edu|埃杜|Edu|BRA|1978|2004|ARS|CM|-|66,70,80,76,70,72|
parlour|帕洛尔|Ray Parlour|ENG|1973|2004|ARS|CM|RM|70,62,74,70,74,76|
neuer13|诺伊尔|Manuel Neuer|GER|1986|2013|FCB|GK|-|88,90,86,90,92,88|neuer_sweep
lahm|拉姆|Philipp Lahm|GER|1983|2013|FCB|RB|CDM|80,60,84,82,86,66|
boateng|博阿滕|Jérôme Boateng|GER|1988|2013|FCB|CB|-|78,46,68,64,85,84|
dante|丹特|Dante|BRA|1983|2013|FCB|CB|-|62,44,66,60,84,82|
alaba|阿拉巴|David Alaba|AUT|1992|2013|FCB|LB|CM|84,72,80,80,78,72|
jmartinez|哈维·马丁内斯|Javi Martínez|ESP|1988|2013|FCB|CDM|CB|64,60,76,70,84,84|
schweini|施魏因施泰格|Bastian Schweinsteiger|GER|1984|2013|FCB|CM|CDM|70,78,88,80,76,78|
kroos13|克罗斯|Toni Kroos|GER|1990|2013|FCB|CAM|CM|60,80,88,82,58,64|
muller13|穆勒|Thomas Müller|GER|1989|2013|FCB|CAM|ST|76,84,80,78,46,70|muller_space
ribery|里贝里|Franck Ribéry|FRA|1983|2013|FCB|LW|-|88,80,84,92,36,66|
robben|罗本|Arjen Robben|NED|1984|2013|FCB|RW|-|90,87,82,91,32,64|
mandzukic|曼朱基奇|Mario Mandžukić|CRO|1986|2013|FCB|ST|-|72,82,68,74,50,84|
gomez|戈麦斯|Mario Gómez|GER|1985|2013|FCB|ST|-|70,85,60,70,30,82|
shaqiri|沙奇里|Xherdan Shaqiri|SUI|1991|2013|FCB|RW|CAM|82,74,76,82,36,64|
julio|儒利奥·塞萨尔|Júlio César|BRA|1979|2010|INT|GK|-|86,88,80,84,78,74|
maicon|麦孔|Maicon|BRA|1981|2010|INT|RB|-|86,74,80,80,80,84|
lucio|卢西奥|Lúcio|BRA|1978|2010|INT|CB|-|74,52,66,66,88,86|
samuel|萨穆埃尔|Walter Samuel|ARG|1978|2010|INT|CB|-|60,46,58,54,88,86|
zanetti|萨内蒂|Javier Zanetti|ARG|1973|2010|INT|LB|CDM|74,56,78,76,82,76|
chivu|基伏|Cristian Chivu|ROU|1980|2010|INT|LB|CB|68,60,74,66,80,76|
cambiasso|坎比亚索|Esteban Cambiasso|ARG|1980|2010|INT|CDM|CM|62,66,82,74,84,76|
motta|莫塔|Thiago Motta|BRA|1982|2010|INT|CDM|CM|56,66,82,74,80,78|
stankovic|斯坦科维奇|Dejan Stanković|SRB|1978|2010|INT|CM|-|70,80,80,76,70,76|
sneijder|斯内德|Wesley Sneijder|NED|1984|2010|INT|CAM|-|72,84,90,84,44,62|
etoo10|埃托奥|Samuel Eto'o|CMR|1981|2010|INT|RW|ST|86,86,76,84,52,76|
milito|米利托|Diego Milito|ARG|1979|2010|INT|ST|-|74,89,72,82,36,74|
pandev|潘德夫|Goran Pandev|MKD|1983|2010|INT|LW|-|76,76,76,80,44,66|
balotelli10|巴洛特利|Mario Balotelli|ITA|1990|2010|INT|ST|-|80,78,64,76,30,82|
cech12|切赫|Petr Čech|CZE|1982|2012|CHE|GK|-|86,86,84,88,80,72|cech_wall
ivanovic|伊万诺维奇|Branislav Ivanović|SRB|1984|2012|CHE|RB|CB|76,60,70,66,84,86|
cahill|卡希尔|Gary Cahill|ENG|1985|2012|CHE|CB|-|64,52,62,58,83,82|
terry12|特里|John Terry|ENG|1980|2012|CHE|CB|-|56,52,66,60,88,84|
acole12|阿什利·科尔|Ashley Cole|ENG|1980|2012|CHE|LB|-|82,54,76,78,86,70|
dluiz|大卫·路易斯|David Luiz|BRA|1987|2012|CHE|CB|CDM|72,64,74,72,80,80|
mikel|米克尔|John Obi Mikel|NGA|1987|2012|CHE|CDM|-|60,54,74,68,78,82|
lampard12|兰帕德|Frank Lampard|ENG|1978|2012|CHE|CM|CAM|66,86,84,78,62,74|
ramires|拉米雷斯|Ramires|BRA|1987|2012|CHE|CM|RM|86,66,74,76,74,74|
mata12|马塔|Juan Mata|ESP|1988|2012|CHE|CAM|LW|72,78,86,86,36,58|
drogba12|德罗巴|Didier Drogba|CIV|1978|2012|CHE|ST|-|74,86,68,78,36,90|
torres12|托雷斯|Fernando Torres|ESP|1984|2012|CHE|ST|-|82,80,70,80,30,74|
essien|埃辛|Michael Essien|GHA|1982|2012|CHE|CM|CDM|70,70,76,74,80,86|
kalou|卡卢|Salomon Kalou|CIV|1985|2012|CHE|LW|RW|82,74,70,78,36,68|
dudek|杜德克|Jerzy Dudek|POL|1973|2005|LIV|GK|-|82,82,74,78,72,72|
finnan|芬南|Steve Finnan|IRL|1976|2005|LIV|RB|-|74,52,72,70,78,72|
carragher|卡拉格|Jamie Carragher|ENG|1978|2005|LIV|CB|-|66,40,60,58,87,80|
hyypia|海皮亚|Sami Hyypiä|FIN|1973|2005|LIV|CB|-|54,52,64,56,87,86|
traore|特拉奥雷|Djimi Traoré|MLI|1980|2005|LIV|LB|-|72,40,60,62,76,76|
riise|里瑟|John Arne Riise|NOR|1980|2005|LIV|LB|LM|80,80,74,70,74,80|
gerrard05|杰拉德|Steven Gerrard|ENG|1980|2005|LIV|CM|CAM|80,88,88,82,74,82|
alonso05|阿隆索|Xabi Alonso|ESP|1981|2005|LIV|CM|CDM|58,76,90,76,74,72|
hamann|哈曼|Dietmar Hamann|GER|1973|2005|LIV|CDM|-|54,64,78,68,82,78|
lgarcia|路易斯·加西亚|Luis García|ESP|1978|2005|LIV|RM|CAM|76,76,76,80,40,58|
kewell|科威尔|Harry Kewell|AUS|1978|2005|LIV|LM|-|80,74,76,80,36,62|
baros|巴罗什|Milan Baroš|CZE|1981|2005|LIV|ST|-|82,78,62,78,30,72|
cisse|西塞|Djibril Cissé|FRA|1981|2005|LIV|ST|-|90,78,60,74,30,76|
smicer|斯米切尔|Vladimír Šmicer|CZE|1973|2005|LIV|CAM|RM|72,76,76,78,40,62|
buffon15|布冯|Gianluigi Buffon|ITA|1978|2015|JUV|GK|-|84,86,82,88,76,72|buffon_calm
lichtsteiner|利希施泰纳|Stephan Lichtsteiner|SUI|1984|2015|JUV|RB|RM|82,60,74,72,78,78|
bonucci|博努奇|Leonardo Bonucci|ITA|1987|2015|JUV|CB|-|60,56,80,64,85,78|
chiellini|基耶利尼|Giorgio Chiellini|ITA|1984|2015|JUV|CB|LB|68,50,60,58,89,86|
barzagli|巴尔扎利|Andrea Barzagli|ITA|1981|2015|JUV|CB|-|56,40,62,56,87,80|
evra15|埃弗拉|Patrice Evra|FRA|1981|2015|JUV|LB|-|74,56,74,72,76,72|
pirlo15|皮尔洛|Andrea Pirlo|ITA|1979|2015|JUV|CM|CDM|50,76,92,82,60,58|pirlo_long
marchisio|马尔基西奥|Claudio Marchisio|ITA|1986|2015|JUV|CM|CDM|72,72,82,78,76,72|
pogba15|博格巴|Paul Pogba|FRA|1993|2015|JUV|CM|-|76,80,82,84,72,86|
vidal15|比达尔|Arturo Vidal|CHI|1987|2015|JUV|CM|CDM|74,78,80,78,82,84|
tevez15|特维斯|Carlos Tevez|ARG|1984|2015|JUV|ST|CF|76,86,80,86,44,80|
morata15|莫拉塔|Álvaro Morata|ESP|1992|2015|JUV|ST|-|78,80,68,78,30,78|
llorente|略伦特|Fernando Llorente|ESP|1985|2015|JUV|ST|-|56,80,66,70,36,86|
pereyra|佩雷拉|Roberto Pereyra|ARG|1991|2015|JUV|CM|CAM|76,70,74,78,60,70|
messi12|梅西|Lionel Messi|ARG|1987|2012|BAR|CF|RW|91,94,89,97,32,64|messi_god
messi22|梅西|Lionel Messi|ARG|1987|2022|PSG|RW|CAM|78,90,92,93,34,64|messi_god
r9_97|罗纳尔多|Ronaldo Nazário|BRA|1976|1997|BAR|ST|-|97,94,78,96,30,82|r9_alien
dinho05|罗纳尔迪尼奥|Ronaldinho|BRA|1980|2005|BAR|LW|CAM|88,88,90,97,34,76|dinho_samba
zidane02|齐达内|Zinedine Zidane|FRA|1972|2002|RMA|CAM|CM|74,84,92,94,56,80|zidane_grace
maldini03|马尔蒂尼|Paolo Maldini|ITA|1968|2003|MIL|CB|LB|72,50,74,68,94,80|maldini_line
xavi11|哈维|Xavi|ESP|1980|2011|BAR|CM|-|66,72,95,88,64,62|xavi_net
iniesta12|伊涅斯塔|Andrés Iniesta|ESP|1984|2012|BAR|CM|LW|76,76,90,93,58,62|iniesta_tight
busquets15|布斯克茨|Sergio Busquets|ESP|1988|2015|BAR|CDM|-|54,56,86,80,86,76|busquets_wall
neymar15|内马尔|Neymar|BRA|1992|2015|BAR|LW|-|91,84,82,94,32,60|neymar_phantom
suarez15|苏亚雷斯|Luis Suárez|URU|1987|2015|BAR|ST|-|82,92,80,86,44,82|suarez_hunter
beckham99|贝克汉姆|David Beckham|ENG|1975|1999|MUN|RM|CM|76,80,92,80,58,72|beckham_bend
rcarlos02|罗伯特·卡洛斯|Roberto Carlos|BRA|1973|2002|RMA|LB|-|92,82,80,82,78,80|rc_physics
cannavaro06|卡纳瓦罗|Fabio Cannavaro|ITA|1973|2006|JUV|CB|-|78,40,64,64,93,82|cannavaro_read
debruyne20|德布劳内|Kevin De Bruyne|BEL|1991|2020|MCI|CAM|CM|76,86,94,86,62,76|kdb_vision
modric18|莫德里奇|Luka Modrić|CRO|1985|2018|RMA|CM|-|74,76,91,90,70,66|modric_metro
modric22|莫德里奇|Luka Modrić|CRO|1985|2022|RMA|CM|-|70,76,90,88,68,64|modric_metro
cech05|切赫|Petr Čech|CZE|1982|2005|CHE|GK|-|86,88,84,88,80,72|cech_wall
terry05|特里|John Terry|ENG|1980|2005|CHE|CB|-|66,52,64,58,90,86|
lampard05|兰帕德|Frank Lampard|ENG|1978|2005|CHE|CM|-|72,88,86,80,66,78|
figo00|菲戈|Luís Figo|POR|1972|2000|BAR|RW|-|86,82,86,90,40,72|
rivaldo99|里瓦尔多|Rivaldo|BRA|1972|1999|BAR|LW|CAM|80,92,84,90,36,76|
shevchenko04|舍甫琴科|Andriy Shevchenko|UKR|1976|2004|MIL|ST|-|90,93,76,84,34,80|
nedved03|内德维德|Pavel Nedvěd|CZE|1972|2003|JUV|LM|CAM|80,86,84,86,60,78|
totti01|托蒂|Francesco Totti|ITA|1976|2001|ROM|CF|CAM|76,88,90,88,40,76|
vanni03|范尼|Ruud van Nistelrooy|NED|1976|2003|MUN|ST|-|78,92,66,80,30,80|
lewa20|莱万多夫斯基|Robert Lewandowski|POL|1988|2020|FCB|ST|-|78,94,80,86,44,84|
mbappe18|姆巴佩|Kylian Mbappé|FRA|1998|2018|PSG|ST|LW|96,84,78,90,34,72|
salah18|萨拉赫|Mohamed Salah|EGY|1992|2018|LIV|RW|-|93,88,80,89,44,74|
vvd19|范戴克|Virgil van Dijk|NED|1991|2019|LIV|CB|-|78,60,72,70,92,88|
benzema22|本泽马|Karim Benzema|FRA|1987|2022|RMA|ST|-|76,90,84,88,40,78|
haaland23|哈兰德|Erling Haaland|NOR|2000|2023|MCI|ST|-|90,93,66,80,40,90|
kane18|凯恩|Harry Kane|ENG|1993|2018|TOT|ST|-|70,92,82,80,44,82|
ibra09|伊布拉希莫维奇|Zlatan Ibrahimović|SWE|1981|2009|INT|ST|-|74,88,80,86,34,88|
casillas08|卡西利亚斯|Iker Casillas|ESP|1981|2008|RMA|GK|-|90,92,80,86,72,70|casillas_reflex
kante16|坎特|N'Golo Kanté|FRA|1991|2016|LEI|CDM|CM|78,62,76,80,88,82|
courtois22|库尔图瓦|Thibaut Courtois|BEL|1992|2022|RMA|GK|-|88,86,84,88,74,76|courtois_reach
degea18|德赫亚|David de Gea|ESP|1990|2018|MUN|GK|-|88,92,80,84,74,72|degea_feet
oblak16|奥布拉克|Jan Oblak|SVN|1993|2016|ATM|GK|-|88,88,86,90,72,70|oblak_pos
ederson19|埃德森|Ederson|BRA|1993|2019|MCI|GK|-|82,84,80,84,84,92|ederson_kick
emartinez22|埃米利亚诺·马丁内斯|Emiliano Martínez|ARG|1992|2022|AVL|GK|-|84,84,80,84,78,76|emart_pen
rodri24|罗德里|Rodri|ESP|1996|2024|MCI|CDM|CM|62,72,86,80,85,84|rodri_anchor
yamal25|亚马尔|Lamine Yamal|ESP|2007|2025|BAR|RW|-|86,80,84,92,30,58|yamal_curl
pedri25|佩德里|Pedri|ESP|2002|2025|BAR|CM|CAM|74,72,88,90,64,64|
raphinha25|拉菲尼亚|Raphinha|BRA|1996|2025|BAR|LW|RW|88,84,82,86,44,70|
cubarsi25|库巴西|Pau Cubarsí|ESP|2007|2025|BAR|CB|-|70,40,78,66,82,72|
dejong25|德容|Frenkie de Jong|NED|1997|2025|BAR|CM|-|76,66,86,86,74,74|
bellingham24|贝林厄姆|Jude Bellingham|ENG|2003|2024|RMA|CAM|CM|80,85,82,86,72,84|bellingham_surge
vini24|维尼修斯|Vinícius Júnior|BRA|2000|2024|RMA|LW|-|95,84,80,92,30,68|vini_burst
valverde24|巴尔韦德|Federico Valverde|URU|1998|2024|RMA|CM|RM|88,80,82,82,74,82|
saka25|萨卡|Bukayo Saka|ENG|2001|2025|ARS|RW|-|86,80,82,88,56,68|
rice25|赖斯|Declan Rice|ENG|1999|2025|ARS|CDM|CM|74,72,82,80,84,84|
saliba25|萨利巴|William Saliba|FRA|2001|2025|ARS|CB|-|80,40,72,72,88,82|
odegaard24|厄德高|Martin Ødegaard|NOR|1998|2024|ARS|CAM|-|74,80,90,88,58,64|
musiala25|穆西亚拉|Jamal Musiala|GER|2003|2025|FCB|CAM|LW|80,80,82,92,46,62|
kimmich25|基米希|Joshua Kimmich|GER|1995|2025|FCB|CDM|RB|70,70,88,82,80,72|
olise25|奥利塞|Michael Olise|FRA|2001|2025|FCB|RW|-|82,82,86,88,40,62|
wirtz25|维尔茨|Florian Wirtz|GER|2003|2025|LEV|CAM|-|78,82,88,90,50,64|
kvara25|克瓦拉茨赫利亚|Khvicha Kvaratskhelia|GEO|2001|2025|PSG|LW|-|84,80,80,90,40,72|
dembele25|登贝莱|Ousmane Dembélé|FRA|1997|2025|PSG|RW|ST|90,86,82,90,42,66|
vitinha25|维蒂尼亚|Vitinha|POR|2000|2025|PSG|CM|-|74,72,88,88,70,66|
hakimi25|阿什拉夫|Achraf Hakimi|MAR|1998|2025|PSG|RB|-|91,72,80,82,78,78|
donnarumma25|多纳鲁马|Gianluigi Donnarumma|ITA|1999|2025|PSG|GK|-|88,88,80,84,72,70|
doue25|杜埃|Désiré Doué|FRA|2005|2025|PSG|RW|LW|84,78,80,86,42,62|
neves25|若昂·内维斯|João Neves|POR|2004|2025|PSG|CM|CDM|76,66,84,84,76,70|
lautaro24|劳塔罗|Lautaro Martínez|ARG|1997|2024|INT|ST|-|84,88,74,84,46,80|
barella24|巴雷拉|Nicolò Barella|ITA|1997|2024|INT|CM|-|80,76,84,84,74,76|
foden24|福登|Phil Foden|ENG|2000|2024|MCI|CAM|RW|82,84,84,90,52,62|
gvardiol24|格瓦迪奥尔|Joško Gvardiol|CRO|2002|2024|MCI|CB|LB|78,58,76,76,86,82|
palmer24|帕尔默|Cole Palmer|ENG|2002|2024|CHE|CAM|RW|78,86,86,86,44,62|
isak25|伊萨克|Alexander Isak|SWE|1999|2025|NEW|ST|-|86,88,74,84,40,74|
macallister25|麦卡利斯特|Alexis Mac Allister|ARG|1998|2025|LIV|CM|-|70,76,86,84,74,72|
alisson20|阿利松|Alisson|BRA|1992|2020|LIV|GK|-|88,88,86,90,80,84|
trent20|阿诺德|Trent Alexander-Arnold|ENG|1998|2020|LIV|RB|-|76,74,90,80,74,70|
bruno21|B·费尔南德斯|Bruno Fernandes|POR|1994|2021|MUN|CAM|-|72,84,88,82,64,74|
dias21|鲁本·迪亚斯|Rúben Dias|POR|1997|2021|MCI|CB|-|70,40,70,66,90,84|
son22|孙兴慜|Son Heung-min|KOR|1992|2022|TOT|LW|ST|88,88,80,86,42,70|
griezmann18|格列兹曼|Antoine Griezmann|FRA|1991|2018|ATM|ST|CF|80,88,84,86,56,70|
leao23|莱奥|Rafael Leão|POR|1999|2023|MIL|LW|-|93,80,76,88,30,76|
theo22|特奥|Theo Hernández|FRA|1997|2022|MIL|LB|-|93,74,78,82,76,82|
fabinho20|法比尼奥|Fabinho|BRA|1993|2020|LIV|CDM|CB|64,64,78,72,86,86|
robertson20|罗伯逊|Andy Robertson|SCO|1994|2020|LIV|LB|-|84,58,82,80,80,80|
henderson20|亨德森|Jordan Henderson|ENG|1990|2020|LIV|CM|CDM|66,70,82,76,78,80|
firmino20|菲尔米诺|Roberto Firmino|BRA|1991|2020|LIV|CF|ST|78,82,82,88,60,78|
mane20|马内|Sadio Mané|SEN|1992|2020|LIV|LW|ST|92,84,78,88,44,78|
walker23|沃克|Kyle Walker|ENG|1990|2023|MCI|RB|CB|90,60,76,78,80,82|
stones23|斯通斯|John Stones|ENG|1994|2023|MCI|CB|CDM|70,50,80,76,84,78|
gundogan23|京多安|İlkay Gündoğan|GER|1990|2023|MCI|CM|CAM|66,82,86,84,70,70|
grealish23|格拉利什|Jack Grealish|ENG|1995|2023|MCI|LW|CAM|78,74,84,88,44,72|
mahrez23|马赫雷斯|Riyad Mahrez|ALG|1991|2023|MCI|RW|-|80,82,84,89,38,62|
militao22|米利唐|Éder Militão|BRA|1998|2022|RMA|CB|-|82,48,64,70,86,84|
mendy22|门迪|Ferland Mendy|FRA|1995|2022|RMA|LB|-|86,58,74,80,82,84|
camavinga22|卡马文加|Eduardo Camavinga|FRA|2002|2022|RMA|CM|CDM|80,64,78,84,78,80|
schmeichel16|卡斯帕·舒梅切尔|Kasper Schmeichel|DEN|1986|2016|LEI|GK|-|82,86,78,82,84,84|
morgan16|摩根|Wes Morgan|JAM|1984|2016|LEI|CB|-|50,40,56,52,82,88|
huth16|胡特|Robert Huth|GER|1984|2016|LEI|CB|-|46,48,52,48,84,90|
fuchs16|富克斯|Christian Fuchs|AUT|1986|2016|LEI|LB|-|72,62,76,70,78,80|
drinkwater16|德林克沃特|Danny Drinkwater|ENG|1990|2016|LEI|CM|CDM|68,66,82,74,76,76|
vardy16|瓦尔迪|Jamie Vardy|ENG|1987|2016|LEI|ST|-|94,86,70,80,44,80|
mahrez16|马赫雷斯|Riyad Mahrez|ALG|1991|2016|LEI|RW|-|84,82,82,90,38,60|
godin14|戈丁|Diego Godín|URU|1986|2014|ATM|CB|-|62,52,62,60,90,86|
juanfran14|胡安弗兰|Juanfran|ESP|1985|2014|ATM|RB|-|82,56,76,76,80,74|
filipe14|菲利佩·路易斯|Filipe Luís|BRA|1985|2014|ATM|LB|-|78,58,80,80,82,76|
gabi14|加比|Gabi|ESP|1983|2014|ATM|CDM|CM|62,68,80,72,80,80|
koke14|科克|Koke|ESP|1992|2014|ATM|CM|LM|72,72,86,82,70,74|
costa14|迭戈·科斯塔|Diego Costa|ESP|1988|2014|ATM|ST|-|80,86,64,80,46,90|
xhaka24|扎卡|Granit Xhaka|SUI|1992|2024|LEV|CDM|CM|56,76,88,76,78,80|
frimpong24|弗林蓬|Jeremie Frimpong|NED|2000|2024|LEV|RB|RM|94,72,76,86,66,64|
grimaldo24|格里马尔多|Alejandro Grimaldo|ESP|1995|2024|LEV|LB|LM|80,80,86,84,70,64|
tah24|塔|Jonathan Tah|GER|1996|2024|LEV|CB|-|72,40,64,62,86,86|
hradecky24|赫拉德茨基|Lukáš Hrádecký|FIN|1989|2024|LEV|GK|-|80,82,80,82,76,82|
makelele05|马克莱莱|Claude Makélélé|FRA|1973|2005|CHE|CDM|-|70,48,76,74,86,80|
carvalho05|里卡多·卡瓦略|Ricardo Carvalho|POR|1978|2005|CHE|CB|-|72,42,66,66,88,80|
stam99|斯塔姆|Jaap Stam|NED|1972|1999|MUN|CB|-|74,40,62,58,90,90|
keane99|罗伊·基恩|Roy Keane|IRL|1971|1999|MUN|CM|CDM|72,70,80,74,84,86|
gneville99|加里·内维尔|Gary Neville|ENG|1975|1999|MUN|RB|CB|72,46,74,66,82,78|
cole99|安迪·科尔|Andy Cole|ENG|1971|1999|MUN|ST|-|86,86,66,82,36,74|
lloris17|洛里斯|Hugo Lloris|FRA|1986|2017|TOT|GK|-|86,90,80,84,86,72|
alderweireld17|阿尔德维雷尔德|Toby Alderweireld|BEL|1989|2017|TOT|CB|RB|66,56,78,66,88,80|
vertonghen17|维尔通亨|Jan Vertonghen|BEL|1987|2017|TOT|CB|LB|66,56,74,70,88,80|
alli17|阿里|Dele Alli|ENG|1996|2017|TOT|CAM|CM|76,82,80,84,58,78|
maignan22|迈尼昂|Mike Maignan|FRA|1995|2022|MIL|GK|-|86,88,82,86,80,86|
bernardo23|B·席尔瓦|Bernardo Silva|POR|1994|2023|MCI|RW|CM|76,76,86,90,64,64|
terstegen23|特尔施特根|Marc-André ter Stegen|GER|1992|2023|BAR|GK|-|86,88,84,86,80,90|
gyokeres25|约克雷斯|Viktor Gyökeres|SWE|1998|2025|SPO|ST|-|88,88,72,82,44,88|
nicow24|尼科·威廉斯|Nico Williams|ESP|2002|2024|ATH|LW|-|92,76,78,88,36,64|
`;
  const NAT = {
    ESP: ['西班牙', '🇪🇸'], FRA: ['法国', '🇫🇷'], BRA: ['巴西', '🇧🇷'], MEX: ['墨西哥', '🇲🇽'], CIV: ['科特迪瓦', '🇨🇮'], MLI: ['马里', '🇲🇱'],
    ARG: ['阿根廷', '🇦🇷'], CMR: ['喀麦隆', '🇨🇲'], BLR: ['白俄罗斯', '🇧🇾'], CRC: ['哥斯达黎加', '🇨🇷'], CRO: ['克罗地亚', '🇭🇷'], GER: ['德国', '🇩🇪'],
    WAL: ['威尔士', '🏴'], POR: ['葡萄牙', '🇵🇹'], ITA: ['意大利', '🇮🇹'], CZE: ['捷克', '🇨🇿'], NED: ['荷兰', '🇳🇱'], GEO: ['格鲁吉亚', '🇬🇪'],
    ENG: ['英格兰', '🏴'], SRB: ['塞尔维亚', '🇷🇸'], KOR: ['韩国', '🇰🇷'], SWE: ['瑞典', '🇸🇪'], AUT: ['奥地利', '🇦🇹'], SUI: ['瑞士', '🇨🇭'],
    ROU: ['罗马尼亚', '🇷🇴'], MKD: ['北马其顿', '🇲🇰'], NGA: ['尼日利亚', '🇳🇬'], GHA: ['加纳', '🇬🇭'], POL: ['波兰', '🇵🇱'], IRL: ['爱尔兰', '🇮🇪'],
    FIN: ['芬兰', '🇫🇮'], NOR: ['挪威', '🇳🇴'], AUS: ['澳大利亚', '🇦🇺'], CHI: ['智利', '🇨🇱'], URU: ['乌拉圭', '🇺🇾'], BEL: ['比利时', '🇧🇪'],
    UKR: ['乌克兰', '🇺🇦'], EGY: ['埃及', '🇪🇬'], SVN: ['斯洛文尼亚', '🇸🇮'], MAR: ['摩洛哥', '🇲🇦'],
    SCO: ['苏格兰', '🏴'], SEN: ['塞内加尔', '🇸🇳'], ALG: ['阿尔及利亚', '🇩🇿'], DEN: ['丹麦', '🇩🇰'], JAM: ['牙买加', '🇯🇲'],
  };
  // 已与维基百科对应赛季页面的阵容名单逐一核对“该球员属于该赛季该俱乐部一线队”（2026-12 核对）。
  // 核对范围仅限身份/赛季/俱乐部归属；六维数值始终是游戏设计值。
  const VERIFIED = {
    'BAR:2009': 'https://en.wikipedia.org/wiki/2008%E2%80%9309_FC_Barcelona_season',
    'RMA:2017': 'https://en.wikipedia.org/wiki/2016%E2%80%9317_Real_Madrid_CF_season',
    'MIL:2007': 'https://en.wikipedia.org/wiki/2006%E2%80%9307_AC_Milan_season',
    'MUN:2008': 'https://en.wikipedia.org/wiki/2007%E2%80%9308_Manchester_United_F.C._season',
    'ARS:2004': 'https://en.wikipedia.org/wiki/2003%E2%80%9304_Arsenal_F.C._season',
    'FCB:2013': 'https://en.wikipedia.org/wiki/2012%E2%80%9313_FC_Bayern_Munich_season',
    'CHE:2012': 'https://en.wikipedia.org/wiki/2011%E2%80%9312_Chelsea_F.C._season',
    'JUV:2015': 'https://en.wikipedia.org/wiki/2014%E2%80%9315_Juventus_FC_season',
    'INT:2010': 'https://en.wikipedia.org/wiki/2009%E2%80%9310_Inter_Milan_season',
    'LIV:2005': 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Liverpool_F.C._season',
  };
  // 逐个核对（2026-12-02）：确认该球员在该赛季属于该俱乐部一线队名单；六项数值仍为游戏设计值
  const VERIFIED_P = {
    fabinho20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    robertson20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    henderson20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    firmino20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    mane20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    walker23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    stones23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    gundogan23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    grealish23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    mahrez23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    militao22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Real_Madrid_CF_season',
    mendy22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Real_Madrid_CF_season',
    camavinga22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Real_Madrid_CF_season',
    schmeichel16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    morgan16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    huth16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    fuchs16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    drinkwater16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    vardy16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    mahrez16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    godin14: 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Atl%C3%A9tico_Madrid_season',
    juanfran14: 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Atl%C3%A9tico_Madrid_season',
    filipe14: 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Atl%C3%A9tico_Madrid_season',
    gabi14: 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Atl%C3%A9tico_Madrid_season',
    koke14: 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Atl%C3%A9tico_Madrid_season',
    costa14: 'https://en.wikipedia.org/wiki/2013%E2%80%9314_Atl%C3%A9tico_Madrid_season',
    xhaka24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Bayer_04_Leverkusen_season',
    frimpong24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Bayer_04_Leverkusen_season',
    grimaldo24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Bayer_04_Leverkusen_season',
    tah24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Bayer_04_Leverkusen_season',
    hradecky24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Bayer_04_Leverkusen_season',
    makelele05: 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Chelsea_F.C._season',
    carvalho05: 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Chelsea_F.C._season',
    stam99: 'https://en.wikipedia.org/wiki/1998%E2%80%9399_Manchester_United_F.C._season',
    keane99: 'https://en.wikipedia.org/wiki/1998%E2%80%9399_Manchester_United_F.C._season',
    gneville99: 'https://en.wikipedia.org/wiki/1998%E2%80%9399_Manchester_United_F.C._season',
    cole99: 'https://en.wikipedia.org/wiki/1998%E2%80%9399_Manchester_United_F.C._season',
    lloris17: 'https://en.wikipedia.org/wiki/2016%E2%80%9317_Tottenham_Hotspur_F.C._season',
    alderweireld17: 'https://en.wikipedia.org/wiki/2016%E2%80%9317_Tottenham_Hotspur_F.C._season',
    vertonghen17: 'https://en.wikipedia.org/wiki/2016%E2%80%9317_Tottenham_Hotspur_F.C._season',
    alli17: 'https://en.wikipedia.org/wiki/2016%E2%80%9317_Tottenham_Hotspur_F.C._season',
    rodri24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Manchester_City_F.C._season',
    yamal25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Barcelona_season',
    pedri25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Barcelona_season',
    raphinha25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Barcelona_season',
    cubarsi25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Barcelona_season',
    dejong25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Barcelona_season',
    bellingham24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Real_Madrid_CF_season',
    vini24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Real_Madrid_CF_season',
    valverde24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Real_Madrid_CF_season',
    saka25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Arsenal_F.C._season',
    rice25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Arsenal_F.C._season',
    saliba25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Arsenal_F.C._season',
    odegaard24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Arsenal_F.C._season',
    musiala25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Bayern_Munich_season',
    kimmich25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Bayern_Munich_season',
    olise25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_FC_Bayern_Munich_season',
    wirtz25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Bayer_04_Leverkusen_season',
    kvara25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    dembele25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    vitinha25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    hakimi25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    donnarumma25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    doue25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    neves25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Paris_Saint-Germain_FC_season',
    lautaro24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Inter_Milan_season',
    barella24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Inter_Milan_season',
    foden24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Manchester_City_F.C._season',
    gvardiol24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Manchester_City_F.C._season',
    palmer24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Chelsea_F.C._season',
    isak25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Newcastle_United_F.C._season',
    macallister25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Liverpool_F.C._season',
    alisson20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    trent20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Liverpool_F.C._season',
    bruno21: 'https://en.wikipedia.org/wiki/2020%E2%80%9321_Manchester_United_F.C._season',
    dias21: 'https://en.wikipedia.org/wiki/2020%E2%80%9321_Manchester_City_F.C._season',
    son22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Tottenham_Hotspur_F.C._season',
    griezmann18: 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Atl%C3%A9tico_Madrid_season',
    leao23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_AC_Milan_season',
    theo22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_AC_Milan_season',
    maignan22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_AC_Milan_season',
    bernardo23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    terstegen23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_FC_Barcelona_season',
    gyokeres25: 'https://en.wikipedia.org/wiki/2024%E2%80%9325_Sporting_CP_season',
    nicow24: 'https://en.wikipedia.org/wiki/2023%E2%80%9324_Athletic_Bilbao_season',
    messi12: 'https://en.wikipedia.org/wiki/2011%E2%80%9312_FC_Barcelona_season',
    iniesta12: 'https://en.wikipedia.org/wiki/2011%E2%80%9312_FC_Barcelona_season',
    messi22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Paris_Saint-Germain_FC_season',
    r9_97: 'https://en.wikipedia.org/wiki/1996%E2%80%9397_FC_Barcelona_season',
    dinho05: 'https://en.wikipedia.org/wiki/2004%E2%80%9305_FC_Barcelona_season',
    zidane02: 'https://en.wikipedia.org/wiki/2001%E2%80%9302_Real_Madrid_CF_season',
    rcarlos02: 'https://en.wikipedia.org/wiki/2001%E2%80%9302_Real_Madrid_CF_season',
    maldini03: 'https://en.wikipedia.org/wiki/2002%E2%80%9303_AC_Milan_season',
    xavi11: 'https://en.wikipedia.org/wiki/2010%E2%80%9311_FC_Barcelona_season',
    busquets15: 'https://en.wikipedia.org/wiki/2014%E2%80%9315_FC_Barcelona_season',
    neymar15: 'https://en.wikipedia.org/wiki/2014%E2%80%9315_FC_Barcelona_season',
    suarez15: 'https://en.wikipedia.org/wiki/2014%E2%80%9315_FC_Barcelona_season',
    beckham99: 'https://en.wikipedia.org/wiki/1998%E2%80%9399_Manchester_United_F.C._season',
    cannavaro06: 'https://en.wikipedia.org/wiki/2005%E2%80%9306_Juventus_FC_season',
    debruyne20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_Manchester_City_F.C._season',
    modric18: 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Real_Madrid_CF_season',
    modric22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Real_Madrid_CF_season',
    benzema22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Real_Madrid_CF_season',
    courtois22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Real_Madrid_CF_season',
    cech05: 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Chelsea_F.C._season',
    terry05: 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Chelsea_F.C._season',
    lampard05: 'https://en.wikipedia.org/wiki/2004%E2%80%9305_Chelsea_F.C._season',
    figo00: 'https://en.wikipedia.org/wiki/1999%E2%80%932000_FC_Barcelona_season',
    rivaldo99: 'https://en.wikipedia.org/wiki/1998%E2%80%9399_FC_Barcelona_season',
    shevchenko04: 'https://en.wikipedia.org/wiki/2003%E2%80%9304_AC_Milan_season',
    nedved03: 'https://en.wikipedia.org/wiki/2002%E2%80%9303_Juventus_FC_season',
    totti01: 'https://en.wikipedia.org/wiki/2000%E2%80%9301_AS_Roma_season',
    vanni03: 'https://en.wikipedia.org/wiki/2002%E2%80%9303_Manchester_United_F.C._season',
    lewa20: 'https://en.wikipedia.org/wiki/2019%E2%80%9320_FC_Bayern_Munich_season',
    mbappe18: 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Paris_Saint-Germain_FC_season',
    salah18: 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Liverpool_F.C._season',
    vvd19: 'https://en.wikipedia.org/wiki/2018%E2%80%9319_Liverpool_F.C._season',
    haaland23: 'https://en.wikipedia.org/wiki/2022%E2%80%9323_Manchester_City_F.C._season',
    kane18: 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Tottenham_Hotspur_F.C._season',
    ibra09: 'https://en.wikipedia.org/wiki/2008%E2%80%9309_Inter_Milan_season',
    casillas08: 'https://en.wikipedia.org/wiki/2007%E2%80%9308_Real_Madrid_CF_season',
    kante16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Leicester_City_F.C._season',
    degea18: 'https://en.wikipedia.org/wiki/2017%E2%80%9318_Manchester_United_F.C._season',
    oblak16: 'https://en.wikipedia.org/wiki/2015%E2%80%9316_Atl%C3%A9tico_Madrid_season',
    ederson19: 'https://en.wikipedia.org/wiki/2018%E2%80%9319_Manchester_City_F.C._season',
    emartinez22: 'https://en.wikipedia.org/wiki/2021%E2%80%9322_Aston_Villa_F.C._season',
  };
  const players = RAW.trim().split('\n').map(line => {
    const [key, cn, latin, nat, birth, year, club, pos, alt, attrs, skill] = line.split('|');
    return { key, person: latin, cn, latin, nat, birth: +birth, year: +year, club, pos, alt: alt === '-' ? null : alt,
      attrs: attrs.split(',').map(Number), skill: skill || null, verified: !!(VERIFIED[club + ':' + year] || VERIFIED_P[key]), source: VERIFIED[club + ':' + year] || VERIFIED_P[key] || null };
  });
  // 真实俱乐部（第一阶段每家提供一个可接管年代版本）
  const CLUBS = {
    BAR: { name: '巴塞罗那', latin: 'FC Barcelona', era: 2009, country: 'ESP', city: 'Barcelona', stadium: 'Camp Nou', colors: ['#a50044', '#004d98'], coach: 'Pep Guardiola', coachCn: '瓜迪奥拉', coachSkill: 'mgr_possession', formation: '4-3-3', template: 'tikitaka' },
    RMA: { name: '皇家马德里', latin: 'Real Madrid', era: 2017, country: 'ESP', city: 'Madrid', stadium: 'Santiago Bernabéu', colors: ['#f4f4f4', '#febe10'], coach: 'Zinédine Zidane', coachCn: '齐达内', coachSkill: 'mgr_dressing', formation: '4-3-3', template: 'balanced' },
    MIL: { name: 'AC米兰', latin: 'AC Milan', era: 2007, country: 'ITA', city: 'Milano', stadium: 'San Siro', colors: ['#fb090b', '#111111'], coach: 'Carlo Ancelotti', coachCn: '安切洛蒂', coachSkill: 'mgr_dressing', formation: '4-3-1-2', template: 'balanced' },
    MUN: { name: '曼联', latin: 'Manchester United', era: 2008, country: 'ENG', city: 'Manchester', stadium: 'Old Trafford', colors: ['#da291c', '#fbe122'], coach: 'Alex Ferguson', coachCn: '弗格森', coachSkill: 'mgr_mind', formation: '4-4-2', template: 'counter' },
    ARS: { name: '阿森纳', latin: 'Arsenal', era: 2004, country: 'ENG', city: 'London', stadium: 'Highbury', colors: ['#ef0107', '#ffffff'], coach: 'Arsène Wenger', coachCn: '温格', coachSkill: 'mgr_youth', formation: '4-4-2', template: 'balanced' },
    FCB: { name: '拜仁慕尼黑', latin: 'FC Bayern München', era: 2013, country: 'GER', city: 'München', stadium: 'Allianz Arena', colors: ['#dc052d', '#0066b2'], coach: 'Jupp Heynckes', coachCn: '海因克斯', coachSkill: 'mgr_dressing', formation: '4-2-3-1', template: 'highpress' },
    INT: { name: '国际米兰', latin: 'Inter Milan', era: 2010, country: 'ITA', city: 'Milano', stadium: 'San Siro', colors: ['#0068a8', '#111111'], coach: 'José Mourinho', coachCn: '穆里尼奥', coachSkill: 'mgr_mind', formation: '4-2-3-1', template: 'lowblock' },
    CHE: { name: '切尔西', latin: 'Chelsea', era: 2012, country: 'ENG', city: 'London', stadium: 'Stamford Bridge', colors: ['#034694', '#ffffff'], coach: 'Roberto Di Matteo', coachCn: '迪马特奥', coachSkill: null, formation: '4-2-3-1', template: 'lowblock' },
    LIV: { name: '利物浦', latin: 'Liverpool', era: 2005, country: 'ENG', city: 'Liverpool', stadium: 'Anfield', colors: ['#c8102e', '#f6eb61'], coach: 'Rafael Benítez', coachCn: '贝尼特斯', coachSkill: null, formation: '4-2-3-1', template: 'balanced' },
    JUV: { name: '尤文图斯', latin: 'Juventus', era: 2015, country: 'ITA', city: 'Torino', stadium: 'Juventus Stadium', colors: ['#111111', '#ffffff'], coach: 'Massimiliano Allegri', coachCn: '阿莱格里', coachSkill: null, formation: '3-5-2', template: 'balanced' },
  };
  // 其它真实俱乐部名称（仅用于显示“该赛季所属俱乐部”）
  const OTHER = { PSG: '巴黎圣日耳曼', MCI: '曼城', LEV: '勒沃库森', NEW: '纽卡斯尔联', SPO: '葡萄牙体育', ATH: '毕尔巴鄂竞技', ATM: '马德里竞技', AVL: '阿斯顿维拉', ROM: '罗马', TOT: '热刺', LEI: '莱斯特城' };
  // 历史羁绊（成员以“人物”计，任意年代版本同时在阵即可激活）
  const BONDS = [
    { id: 'msn', name: 'MSN', members: ['Lionel Messi', 'Luis Suárez', 'Neymar'], effect: 'combo_attack' },
    { id: 'bbc', name: 'BBC', members: ['Gareth Bale', 'Karim Benzema', 'Cristiano Ronaldo'], effect: 'combo_attack' },
    { id: 'xib', name: '哈白布', members: ['Xavi', 'Andrés Iniesta', 'Sergio Busquets'], effect: 'combo_pass' },
    { id: 'kcm', name: '典礼中场', members: ['Luka Modrić', 'Toni Kroos', 'Casemiro'], effect: 'combo_pass' },
    { id: 'milanmid', name: '米兰黄金中场', members: ['Andrea Pirlo', 'Gennaro Gattuso', 'Clarence Seedorf', 'Kaká'], effect: 'combo_balance' },
    { id: 'blues', name: '铁血蓝军', members: ['Petr Čech', 'John Terry', 'Frank Lampard', 'Didier Drogba'], effect: 'combo_iron' },
    { id: 'redtri', name: '红魔三叉戟', members: ['Cristiano Ronaldo', 'Wayne Rooney', 'Carlos Tevez'], effect: 'combo_attack' },
    { id: 'robbery', name: '罗贝里组合', members: ['Arjen Robben', 'Franck Ribéry'], effect: 'combo_wing' },
    { id: 'inter10', name: '2010国米脊梁', members: ['Júlio César', 'Lúcio', 'Walter Samuel', 'Javier Zanetti', 'Esteban Cambiasso', 'Wesley Sneijder', 'Diego Milito'], effect: 'combo_iron' },
    { id: 'invincible', name: '不败之师核心', members: ['Thierry Henry', 'Dennis Bergkamp', 'Patrick Vieira', 'Robert Pirès'], effect: 'combo_attack' },
    { id: 'bcnback', name: '红蓝铁卫', members: ['Carles Puyol', 'Gerard Piqué'], effect: 'combo_iron' },
    { id: 'bvb', name: '意大利钢闸', members: ['Leonardo Bonucci', 'Giorgio Chiellini', 'Andrea Barzagli', 'Gianluigi Buffon'], effect: 'combo_iron' },
  ];
  Object.assign(CLUBS, {
    MCI: { name: '曼城', latin: 'Manchester City', era: 2023, country: 'ENG', city: 'Manchester', stadium: 'Etihad Stadium', colors: ['#6cabdd', '#fff'] },
    ATM: { name: '马德里竞技', latin: 'Atlético de Madrid', era: 2014, country: 'ESP', city: 'Madrid', stadium: 'Vicente Calderón', colors: ['#cb3524', '#fff'] },
    LEI: { name: '莱斯特城', latin: 'Leicester City', era: 2016, country: 'ENG', city: 'Leicester', stadium: 'King Power Stadium', colors: ['#164a9d', '#fff'] },
  });
  const metadata = {
    'BAR:2006': ["Frank Rijkaard","里杰卡尔德","4-3-3","wings","欧战决赛逆转"],
    'BAR:2015': ["Luis Enrique","路易斯·恩里克","4-3-3","vertical","冲击三冠王"],
    'MCI:2023': ["Pep Guardiola","瓜迪奥拉","4-3-3","tikitaka","用控球打开进球空间"],
    'LIV:2020': ["Jürgen Klopp","克洛普","4-3-3","highpress","用高压反抢冲击联赛"],
    'ATM:2014': ["Diego Simeone","西蒙尼","4-4-2","lowblock","守住领先，打破豪门格局"],
    'LEI:2016': ["Claudio Ranieri","拉涅利","4-4-2","counter","用反击创造冠军奇迹"],
  };
  const sourceIds = {"BAR:2006":131,"BAR:2015":131,"MCI:2023":281,"LIV:2020":31,"ATM:2014":13,"LEI:2016":1003};
  const slugs = {"BAR":"fc-barcelona","MCI":"manchester-city","LIV":"liverpool-fc","ATM":"atletico-de-madrid","LEI":"leicester-city"};
  const supplemental = {
    'BAR:2006': `巴尔德斯|Víctor Valdés|ESP|1982|GK|84
贝莱蒂|Juliano Belletti|BRA|1976|RB|80
普约尔|Carles Puyol|ESP|1978|CB|90
马克斯|Rafael Márquez|MEX|1979|CB/CDM|84
范布隆克霍斯特|Giovanni van Bronckhorst|NED|1975|LB|82
埃德米尔森|Edmílson|BRA|1976|CDM/CB|82
德科|Deco|POR|1977|CM/CAM|88
哈维|Xavi|ESP|1980|CM|86
久利|Ludovic Giuly|FRA|1976|RW|84
埃托奥|Samuel Eto'o|CMR|1981|ST|91
罗纳尔迪尼奥|Ronaldinho|BRA|1980|LW/CAM|95
约尔克拉|Albert Jorquera|ESP|1979|GK|73
奥莱格|Oleguer|ESP|1980|CB/RB|77
西尔维尼奥|Sylvinho|BRA|1974|LB|79
伊涅斯塔|Andrés Iniesta|ESP|1984|CM/CAM|84
范博梅尔|Mark van Bommel|NED|1977|CM/CDM|83
拉尔森|Henrik Larsson|SWE|1971|ST|82
梅西|Lionel Messi|ARG|1987|RW|83`,
    'BAR:2015': `特尔施特根|Marc-André ter Stegen|GER|1992|GK|85
达尼·阿尔维斯|Dani Alves|BRA|1983|RB|87
皮克|Gerard Piqué|ESP|1987|CB|88
马斯切拉诺|Javier Mascherano|ARG|1984|CB/CDM|88
阿尔巴|Jordi Alba|ESP|1989|LB|86
布斯克茨|Sergio Busquets|ESP|1988|CDM/CM|90
拉基蒂奇|Ivan Rakitić|CRO|1988|CM|86
伊涅斯塔|Andrés Iniesta|ESP|1984|CM/CAM|90
梅西|Lionel Messi|ARG|1987|RW/CF|97
苏亚雷斯|Luis Suárez|URU|1987|ST|93
内马尔|Neymar|BRA|1992|LW|92
布拉沃|Claudio Bravo|CHI|1983|GK|84
马蒂厄|Jérémy Mathieu|FRA|1983|CB/LB|80
巴尔特拉|Marc Bartra|ESP|1991|CB|79
阿德里亚诺|Adriano|BRA|1984|LB/RB|80
哈维|Xavi|ESP|1980|CM|87
佩德罗|Pedro|ESP|1987|RW/LW|84
拉菲尼亚|Rafinha|BRA|1993|CM/RW|78`,
    'MCI:2023': `埃德森|Ederson|BRA|1993|GK|89
沃克|Kyle Walker|ENG|1990|RB/CB|87
迪亚斯|Rúben Dias|POR|1997|CB|89
斯通斯|John Stones|ENG|1994|CB/CDM|87
阿克|Nathan Aké|NED|1995|LB/CB|84
罗德里|Rodri|ESP|1996|CDM/CM|92
京多安|İlkay Gündoğan|GER|1990|CM|89
德布劳内|Kevin De Bruyne|BEL|1991|CAM/CM|95
贝尔纳多·席尔瓦|Bernardo Silva|POR|1994|RW/CM|90
哈兰德|Erling Haaland|NOR|2000|ST|95
格拉利什|Jack Grealish|ENG|1995|LW|86
奥尔特加|Stefan Ortega|GER|1992|GK|80
拉波尔特|Aymeric Laporte|ESP|1994|CB|85
阿坎吉|Manuel Akanji|SUI|1995|CB/RB|85
福登|Phil Foden|ENG|2000|LW/CAM|87
马赫雷斯|Riyad Mahrez|ALG|1991|RW|88
阿尔瓦雷斯|Julián Álvarez|ARG|2000|ST/CF|84
刘易斯|Rico Lewis|ENG|2004|RB/CM|76`,
    'LIV:2020': `阿利松|Alisson|BRA|1992|GK|91
阿诺德|Trent Alexander-Arnold|ENG|1998|RB/CM|89
范戴克|Virgil van Dijk|NED|1991|CB|94
戈麦斯|Joe Gomez|ENG|1997|CB/RB|83
罗伯逊|Andrew Robertson|SCO|1994|LB|89
法比尼奥|Fabinho|BRA|1993|CDM/CB|88
亨德森|Jordan Henderson|ENG|1990|CM/CDM|87
维纳尔杜姆|Georginio Wijnaldum|NED|1990|CM|86
萨拉赫|Mohamed Salah|EGY|1992|RW|93
菲尔米诺|Roberto Firmino|BRA|1991|CF/ST|88
马内|Sadio Mané|SEN|1992|LW|93
阿德里安|Adrián|ESP|1987|GK|77
马蒂普|Joël Matip|CMR|1991|CB|84
洛夫伦|Dejan Lovren|CRO|1989|CB|82
米尔纳|James Milner|ENG|1986|CM/LB|83
凯塔|Naby Keïta|GUI|1995|CM|82
奥里吉|Divock Origi|BEL|1995|ST/LW|81
张伯伦|Alex Oxlade-Chamberlain|ENG|1993|CM/RW|82`,
    'ATM:2014': `库尔图瓦|Thibaut Courtois|BEL|1992|GK|89
胡安弗兰|Juanfran|ESP|1985|RB|84
米兰达|Miranda|BRA|1984|CB|86
戈丁|Diego Godín|URU|1986|CB|91
菲利佩·路易斯|Filipe Luís|BRA|1985|LB|86
加比|Gabi|ESP|1983|CM/CDM|87
蒂亚戈|Tiago|POR|1981|CDM/CM|84
科克|Koke|ESP|1992|LM/CM|88
阿尔达·图兰|Arda Turan|TUR|1987|RM/LM|86
大卫·比利亚|David Villa|ESP|1981|ST/LW|87
迭戈·科斯塔|Diego Costa|ESP|1988|ST|91
阿兰苏比亚|Dani Aranzubia|ESP|1979|GK|75
阿尔德韦雷尔德|Toby Alderweireld|BEL|1989|CB/RB|81
因苏亚|Emiliano Insúa|ARG|1989|LB|77
马里奥·苏亚雷斯|Mario Suárez|ESP|1987|CDM|81
劳尔·加西亚|Raúl García|ESP|1986|CAM/ST|84
阿德里安·洛佩斯|Adrián López|ESP|1988|ST/RW|80
克里斯蒂安·罗德里格斯|Cristian Rodríguez|URU|1985|LM|80`,
    'LEI:2016': `舒梅切尔|Kasper Schmeichel|DEN|1986|GK|86
丹尼·辛普森|Danny Simpson|ENG|1987|RB|79
摩根|Wes Morgan|JAM|1984|CB|84
胡特|Robert Huth|GER|1984|CB|84
富克斯|Christian Fuchs|AUT|1986|LB|82
德林克沃特|Danny Drinkwater|ENG|1990|CM|84
坎特|N'Golo Kanté|FRA|1991|CDM/CM|89
奥尔布赖顿|Marc Albrighton|ENG|1989|LM/RM|82
马赫雷斯|Riyad Mahrez|ALG|1991|RM/RW|90
冈崎慎司|Shinji Okazaki|JPN|1986|ST/CF|80
瓦尔迪|Jamie Vardy|ENG|1987|ST|90
施瓦泽|Mark Schwarzer|AUS|1972|GK|74
瓦西莱夫斯基|Marcin Wasilewski|POL|1980|CB|75
本·奇尔韦尔|Ben Chilwell|ENG|1996|LB|74
安迪·金|Andy King|WAL|1988|CM|77
施卢普|Jeffrey Schlupp|GHA|1992|LM/LB|79
格雷|Demarai Gray|ENG|1996|LW/RW|77
乌略亚|Leonardo Ulloa|ARG|1986|ST|80`,
  };
  const roleShape = { GK: [0, 1, -2, 0, -3, -2], CB: [-10, -26, -10, -16, 3, 2], LB: [4, -24, -4, -5, 0, -6], RB: [4, -24, -4, -5, 0, -6], CDM: [-9, -19, 2, -5, 2, 0], CM: [-9, -10, 4, 1, -10, -11], CAM: [-3, 0, 3, 5, -34, -13], LM: [4, -5, 1, 3, -19, -10], RM: [4, -5, 1, 3, -19, -10], LW: [4, 0, 0, 6, -42, -14], RW: [4, 0, 0, 6, -42, -14], CF: [-1, 2, 0, 3, -35, -5], ST: [1, 4, -7, 0, -46, -3] };
  const eras = {};
  for (const [club, base] of Object.entries(CLUBS)) eras[club + ':' + base.era] = { ...base, club };
  for (const [id, rows] of Object.entries(supplemental)) {
    const [club, yearText] = id.split(':'), year = Number(yearText);
    const [coach, coachCn, formation, template, challenge] = metadata[id];
    const base = CLUBS[club];
    const source = `https://www.transfermarkt.com/${slugs[club]}/kader/verein/${sourceIds[id]}/saison_id/${year - 1}`;
    const era = eras[id] = { ...base, club, era: year, coach, coachCn, formation, template, coachSkill: null, challenge, source };
    if (base.era === year) Object.assign(base, era);
    for (const [index, line] of rows.split('\n').entries()) {
      const [cn, latin, nat, birth, positions, rating] = line.split('|');
      const [pos, alt = null] = positions.split('/');
      const normalize = name => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
      const previous = players.find(p => normalize(p.latin) === normalize(latin));
      const current = players.find(p => p.club === club && p.year === year && normalize(p.latin) === normalize(latin));
      if (current) { current.source = current.source || source; current.verified = true; continue; }
      const attrs = roleShape[pos].map(offset => Math.max(20, Math.min(98, Number(rating) + offset)));
      players.push({ key: `season-${club}-${year}-${index}`, person: previous?.person || latin, cn, latin, nat, birth: Number(birth), year, club, pos, alt, attrs, skill: previous?.skill || null, verified: true, source });
    }
  }
  for (const [id, era] of Object.entries(eras)) if (!era.template) Object.assign(era, CLUBS[era.club]);
  NX.REAL = { players, CLUBS, OTHER, NAT, BONDS, VERIFIED, eras };
})(globalThis.NX = globalThis.NX || {});
