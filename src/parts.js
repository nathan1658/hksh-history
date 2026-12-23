// Everything that stands on the set, in building order: later parts can ask earlier ones for trees, cars and people.
// [name, module, share of the loading bar, what the visitor reads meanwhile]
import * as terrain from './world/terrain.js'
import * as streets from './world/streets.js'
import * as racecourse from './world/racecourse.js'
import * as city from './world/city.js'
import * as neighbours from './world/neighbours.js'
import * as temple from './world/temple.js'
import * as estate from './campus/estate.js'
import * as oldfront from './campus/oldfront.js'
import * as mansion from './campus/mansion.js'
import * as central from './campus/central.js'
import * as southwing from './campus/southwing.js'
import * as tower1 from './campus/tower1.js'
import * as tower3 from './campus/tower3.js'
import * as podium from './campus/podium.js'
import * as frontage from './campus/frontage.js'
import * as works from './campus/works.js'
import * as vegetation from './world/vegetation.js'
import * as vehicles from './world/vehicles.js'
import * as people from './world/people.js'
export const PARTS=[
 ['terrain',terrain,8,'鋪展跑馬地的山谷'],['streets',streets,7,'鋪設黃泥涌道與電車軌'],['racecourse',racecourse,6,'整理馬場草地'],['city',city,10,'升起香港的樓宇'],['neighbours',neighbours,6,'重現鄰近街坊'],['temple',temple,4,'安放印度廟'],
 ['estate',estate,6,'種下愉園的花木'],['oldfront',oldfront,3,'砌回一九二二年的石牆與大閘'],['mansion',mansion,7,'修復一九二二年的院舍'],['central',central,7,'興建中院'],['southwing',southwing,7,'興建李樹芬院'],['tower1',tower1,6,'興建李樹培院第一期'],['tower3',tower3,8,'吊裝鋼架與幕牆'],['podium',podium,6,'佈置入口與第二期大樓'],['frontage',frontage,6,'砌好沿街石牆'],['works',works,6,'搭起竹棚'],
 ['vegetation',vegetation,8,'讓樹木長大'],['vehicles',vehicles,5,'讓電車駛入跑馬地'],['people',people,5,'等候病人與醫護到來']
]
