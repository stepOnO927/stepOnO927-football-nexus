// 国家 / 地区代码表：FIFA 三字母代码、英文名（与维基百科赛事名单一致）、中文名、Wikimedia Commons 国旗文件名。
// 国旗图片为公有领域文件，由抓取流程下载到 assets/img/flags/<代码>.png。
(function (NX) {
  'use strict';
  const RAW = `ESP|Spain|西班牙|Flag of Spain.svg
FRA|France|法国|Flag of France.svg
ENG|England|英格兰|Flag of England.svg
GER|Germany|德国|Flag of Germany.svg
ITA|Italy|意大利|Flag of Italy.svg
POR|Portugal|葡萄牙|Flag of Portugal.svg
NED|Netherlands|荷兰|Flag of the Netherlands.svg
BEL|Belgium|比利时|Flag of Belgium (civil).svg
CRO|Croatia|克罗地亚|Flag of Croatia.svg
SRB|Serbia|塞尔维亚|Flag of Serbia.svg
SCG|Serbia and Montenegro|塞尔维亚和黑山|Flag of Serbia and Montenegro.svg
YUG|FR Yugoslavia|南斯拉夫联盟|Flag of Serbia and Montenegro.svg
SUI|Switzerland|瑞士|Flag of Switzerland.svg
DEN|Denmark|丹麦|Flag of Denmark.svg
SWE|Sweden|瑞典|Flag of Sweden.svg
NOR|Norway|挪威|Flag of Norway.svg
AUT|Austria|奥地利|Flag of Austria.svg
POL|Poland|波兰|Flag of Poland.svg
TUR|Turkey|土耳其|Flag of Turkey.svg
SCO|Scotland|苏格兰|Flag of Scotland.svg
WAL|Wales|威尔士|Flag of Wales.svg
NIR|Northern Ireland|北爱尔兰|Flag of Northern Ireland (1953–1972).svg
IRL|Republic of Ireland|爱尔兰|Flag of Ireland.svg
UKR|Ukraine|乌克兰|Flag of Ukraine.svg
CZE|Czech Republic|捷克|Flag of the Czech Republic.svg
SVK|Slovakia|斯洛伐克|Flag of Slovakia.svg
ISL|Iceland|冰岛|Flag of Iceland.svg
SMR|San Marino|圣马力诺|Flag of San Marino.svg
AND|Andorra|安道尔|Flag of Andorra.svg
LIE|Liechtenstein|列支敦士登|Flag of Liechtenstein.svg
RUS|Russia|俄罗斯|Flag of Russia.svg
GRE|Greece|希腊|Flag of Greece.svg
BUL|Bulgaria|保加利亚|Flag of Bulgaria.svg
ROU|Romania|罗马尼亚|Flag of Romania.svg
HUN|Hungary|匈牙利|Flag of Hungary.svg
SVN|Slovenia|斯洛文尼亚|Flag of Slovenia.svg
BIH|Bosnia and Herzegovina|波黑|Flag of Bosnia and Herzegovina.svg
MKD|North Macedonia|北马其顿|Flag of North Macedonia.svg
ALB|Albania|阿尔巴尼亚|Flag of Albania.svg
LVA|Latvia|拉脱维亚|Flag of Latvia.svg
FIN|Finland|芬兰|Flag of Finland.svg
GEO|Georgia|格鲁吉亚|Flag of Georgia.svg
BLR|Belarus|白俄罗斯|Flag of Belarus.svg
BRA|Brazil|巴西|Flag of Brazil.svg
ARG|Argentina|阿根廷|Flag of Argentina.svg
URU|Uruguay|乌拉圭|Flag of Uruguay.svg
COL|Colombia|哥伦比亚|Flag of Colombia.svg
CHI|Chile|智利|Flag of Chile.svg
ECU|Ecuador|厄瓜多尔|Flag of Ecuador.svg
PAR|Paraguay|巴拉圭|Flag of Paraguay.svg
PER|Peru|秘鲁|Flag of Peru.svg
BOL|Bolivia|玻利维亚|Flag of Bolivia.svg
VEN|Venezuela|委内瑞拉|Flag of Venezuela.svg
USA|United States|美国|Flag of the United States.svg
MEX|Mexico|墨西哥|Flag of Mexico.svg
CAN|Canada|加拿大|Flag of Canada.svg
CRC|Costa Rica|哥斯达黎加|Flag of Costa Rica.svg
JAM|Jamaica|牙买加|Flag of Jamaica.svg
PAN|Panama|巴拿马|Flag of Panama.svg
HON|Honduras|洪都拉斯|Flag of Honduras.svg
SLV|El Salvador|萨尔瓦多|Flag of El Salvador.svg
GUA|Guatemala|危地马拉|Flag of Guatemala.svg
CUB|Cuba|古巴|Flag of Cuba.svg
HAI|Haiti|海地|Flag of Haiti.svg
TRI|Trinidad and Tobago|特立尼达和多巴哥|Flag of Trinidad and Tobago.svg
NCA|Nicaragua|尼加拉瓜|Flag of Nicaragua.svg
GRN|Grenada|格林纳达|Flag of Grenada.svg
BLZ|Belize|伯利兹|Flag of Belize.svg
CUW|Curaçao|库拉索|Flag of Curaçao.svg
BER|Bermuda|百慕大|Flag of Bermuda.svg
GUY|Guyana|圭亚那|Flag of Guyana.svg
SUR|Suriname|苏里南|Flag of Suriname.svg
SKN|Saint Kitts and Nevis|圣基茨和尼维斯|Flag of Saint Kitts and Nevis.svg
MTQ|Martinique|马提尼克|
GLP|Guadeloupe|瓜德罗普|
GUF|French Guiana|法属圭亚那|
JPN|Japan|日本|Flag of Japan.svg
KOR|South Korea|韩国|Flag of South Korea.svg
PRK|North Korea|朝鲜|Flag of North Korea.svg
CHN|China PR|中国|Flag of the People's Republic of China.svg
AUS|Australia|澳大利亚|Flag of Australia (converted).svg
IRN|Iran|伊朗|Flag of Iran.svg
KSA|Saudi Arabia|沙特阿拉伯|Flag of Saudi Arabia.svg
QAT|Qatar|卡塔尔|Flag of Qatar.svg
IRQ|Iraq|伊拉克|Flag of Iraq.svg
LBN|Lebanon|黎巴嫩|Flag of Lebanon.svg
THA|Thailand|泰国|Flag of Thailand.svg
IDN|Indonesia|印度尼西亚|Flag of Indonesia.svg
KUW|Kuwait|科威特|Flag of Kuwait.svg
UZB|Uzbekistan|乌兹别克斯坦|Flag of Uzbekistan.svg
BHR|Bahrain|巴林|Flag of Bahrain.svg
JOR|Jordan|约旦|Flag of Jordan.svg
UAE|United Arab Emirates|阿联酋|Flag of the United Arab Emirates.svg
TKM|Turkmenistan|土库曼斯坦|Flag of Turkmenistan.svg
OMA|Oman|阿曼|Flag of Oman.svg
VIE|Vietnam|越南|Flag of Vietnam.svg
MAS|Malaysia|马来西亚|Flag of Malaysia.svg
SYR|Syria|叙利亚|Flag of Syria (2025–).svg
IND|India|印度|Flag of India.svg
PLE|Palestine|巴勒斯坦|Flag of Palestine.svg
KGZ|Kyrgyzstan|吉尔吉斯斯坦|Flag of Kyrgyzstan.svg
PHI|Philippines|菲律宾|Flag of the Philippines.svg
YEM|Yemen|也门|Flag of Yemen.svg
TJK|Tajikistan|塔吉克斯坦|Flag of Tajikistan.svg
HKG|Hong Kong|中国香港|Flag of Hong Kong.svg
NZL|New Zealand|新西兰|Flag of New Zealand.svg
FIJ|Fiji|斐济|Flag of Fiji.svg
TAH|Tahiti|塔希提|Flag of French Polynesia.svg
SOL|Solomon Islands|所罗门群岛|Flag of the Solomon Islands.svg
MAR|Morocco|摩洛哥|Flag of Morocco.svg
SEN|Senegal|塞内加尔|Flag of Senegal.svg
EGY|Egypt|埃及|Flag of Egypt.svg
NGA|Nigeria|尼日利亚|Flag of Nigeria.svg
GHA|Ghana|加纳|Flag of Ghana.svg
CIV|Ivory Coast|科特迪瓦|Flag of Côte d'Ivoire.svg
CMR|Cameroon|喀麦隆|Flag of Cameroon.svg
ALG|Algeria|阿尔及利亚|Flag of Algeria.svg
TUN|Tunisia|突尼斯|Flag of Tunisia.svg
MLI|Mali|马里|Flag of Mali.svg
RSA|South Africa|南非|Flag of South Africa.svg
ANG|Angola|安哥拉|Flag of Angola.svg
TOG|Togo|多哥|Flag of Togo.svg
LBR|Liberia|利比里亚|Flag of Liberia.svg
BFA|Burkina Faso|布基纳法索|Flag of Burkina Faso.svg
COD|DR Congo|刚果（金）|Flag of the Democratic Republic of the Congo.svg
ZAM|Zambia|赞比亚|Flag of Zambia.svg
GUI|Guinea|几内亚|Flag of Guinea.svg
RWA|Rwanda|卢旺达|Flag of Rwanda.svg
KEN|Kenya|肯尼亚|Flag of Kenya.svg
ZIM|Zimbabwe|津巴布韦|Flag of Zimbabwe.svg
BEN|Benin|贝宁|Flag of Benin.svg
LBY|Libya|利比亚|Flag of Libya.svg
NAM|Namibia|纳米比亚|Flag of Namibia.svg
SDN|Sudan|苏丹|Flag of Sudan.svg
MWI|Malawi|马拉维|Flag of Malawi.svg
MOZ|Mozambique|莫桑比克|Flag of Mozambique.svg
GAB|Gabon|加蓬|Flag of Gabon.svg
EQG|Equatorial Guinea|赤道几内亚|Flag of Equatorial Guinea.svg
NIG|Niger|尼日尔|Flag of Niger.svg
BOT|Botswana|博茨瓦纳|Flag of Botswana.svg
CGO|Congo|刚果（布）|Flag of the Republic of the Congo.svg
CPV|Cape Verde|佛得角|Flag of Cape Verde.svg
GNB|Guinea-Bissau|几内亚比绍|Flag of Guinea-Bissau.svg
UGA|Uganda|乌干达|Flag of Uganda.svg
MAD|Madagascar|马达加斯加|Flag of Madagascar.svg
BDI|Burundi|布隆迪|Flag of Burundi.svg
TAN|Tanzania|坦桑尼亚|Flag of Tanzania.svg
MTN|Mauritania|毛里塔尼亚|Flag of Mauritania.svg
ETH|Ethiopia|埃塞俄比亚|Flag of Ethiopia.svg
COM|Comoros|科摩罗|Flag of the Comoros.svg
SLE|Sierra Leone|塞拉利昂|Flag of Sierra Leone.svg
GAM|Gambia|冈比亚|Flag of The Gambia.svg`;
  const LIST = RAW.split('\n').map(l => { const [code, en, cn, flag] = l.split('|'); return { code, en, cn, flag: flag || null }; });
  const BY = {}, BY_EN = {};
  for (const n of LIST) { BY[n.code] = n; BY_EN[n.en] = n; }
  // 别名：维基页面里出现的其他写法
  Object.assign(BY_EN, { 'China': BY.CHN, 'Korea Republic': BY.KOR, 'USA': BY.USA, 'Côte d\'Ivoire': BY.CIV, 'Republic of Macedonia': BY.MKD, 'Macedonia': BY.MKD, 'Czechia': BY.CZE, 'Türkiye': BY.TUR, 'Ireland': BY.IRL, 'Congo DR': BY.COD, 'Iran IR': BY.IRN });
  const cn = code => (BY[code] || {}).cn || code;
  NX.Nations = { LIST, BY, BY_EN, cn };
})(globalThis.NX = globalThis.NX || {});
