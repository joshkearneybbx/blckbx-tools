/**
 * ISO 3166-1 alpha-3 -> alpha-2 map, generated from the public ISO-3166 list.
 * Search Console returns alpha-3 country codes; Intl.DisplayNames needs alpha-2.
 */
const ISO3_TO_ISO2: Record<string, string> = { afg:'af', ala:'ax', alb:'al', dza:'dz', asm:'as', and:'ad', ago:'ao', aia:'ai', ata:'aq', atg:'ag', arg:'ar', arm:'am', abw:'aw', aus:'au', aut:'at', aze:'az', bhs:'bs', bhr:'bh', bgd:'bd', brb:'bb', blr:'by', bel:'be', blz:'bz', ben:'bj', bmu:'bm', btn:'bt', bol:'bo', bes:'bq', bih:'ba', bwa:'bw', bvt:'bv', bra:'br', iot:'io', brn:'bn', bgr:'bg', bfa:'bf', bdi:'bi', cpv:'cv', khm:'kh', cmr:'cm', can:'ca', cym:'ky', caf:'cf', tcd:'td', chl:'cl', chn:'cn', cxr:'cx', cck:'cc', col:'co', com:'km', cog:'cg', cod:'cd', cok:'ck', cri:'cr', civ:'ci', hrv:'hr', cub:'cu', cuw:'cw', cyp:'cy', cze:'cz', dnk:'dk', dji:'dj', dma:'dm', dom:'do', ecu:'ec', egy:'eg', slv:'sv', gnq:'gq', eri:'er', est:'ee', swz:'sz', eth:'et', flk:'fk', fro:'fo', fji:'fj', fin:'fi', fra:'fr', guf:'gf', pyf:'pf', atf:'tf', gab:'ga', gmb:'gm', geo:'ge', deu:'de', gha:'gh', gib:'gi', grc:'gr', grl:'gl', grd:'gd', glp:'gp', gum:'gu', gtm:'gt', ggy:'gg', gin:'gn', gnb:'gw', guy:'gy', hti:'ht', hmd:'hm', vat:'va', hnd:'hn', hkg:'hk', hun:'hu', isl:'is', ind:'in', idn:'id', irn:'ir', irq:'iq', irl:'ie', imn:'im', isr:'il', ita:'it', jam:'jm', jpn:'jp', jey:'je', jor:'jo', kaz:'kz', ken:'ke', kir:'ki', prk:'kp', kor:'kr', kwt:'kw', kgz:'kg', lao:'la', lva:'lv', lbn:'lb', lso:'ls', lbr:'lr', lby:'ly', lie:'li', ltu:'lt', lux:'lu', mac:'mo', mdg:'mg', mwi:'mw', mys:'my', mdv:'mv', mli:'ml', mlt:'mt', mhl:'mh', mtq:'mq', mrt:'mr', mus:'mu', myt:'yt', mex:'mx', fsm:'fm', mda:'md', mco:'mc', mng:'mn', mne:'me', msr:'ms', mar:'ma', moz:'mz', mmr:'mm', nam:'na', nru:'nr', npl:'np', nld:'nl', ncl:'nc', nzl:'nz', nic:'ni', ner:'ne', nga:'ng', niu:'nu', nfk:'nf', mkd:'mk', mnp:'mp', nor:'no', omn:'om', pak:'pk', plw:'pw', pse:'ps', pan:'pa', png:'pg', pry:'py', per:'pe', phl:'ph', pcn:'pn', pol:'pl', prt:'pt', pri:'pr', qat:'qa', reu:'re', rou:'ro', rus:'ru', rwa:'rw', blm:'bl', shn:'sh', kna:'kn', lca:'lc', maf:'mf', spm:'pm', vct:'vc', wsm:'ws', smr:'sm', stp:'st', sau:'sa', sen:'sn', srb:'rs', syc:'sc', sle:'sl', sgp:'sg', sxm:'sx', svk:'sk', svn:'si', slb:'sb', som:'so', zaf:'za', sgs:'gs', ssd:'ss', esp:'es', lka:'lk', sdn:'sd', sur:'sr', sjm:'sj', swe:'se', che:'ch', syr:'sy', twn:'tw', tjk:'tj', tza:'tz', tha:'th', tls:'tl', tgo:'tg', tkl:'tk', ton:'to', tto:'tt', tun:'tn', tur:'tr', tkm:'tm', tca:'tc', tuv:'tv', uga:'ug', ukr:'ua', are:'ae', gbr:'gb', usa:'us', umi:'um', ury:'uy', uzb:'uz', vut:'vu', ven:'ve', vnm:'vn', vgb:'vg', vir:'vi', wlf:'wf', esh:'eh', yem:'ye', zmb:'zm', zwe:'zw' };

const display = new Intl.DisplayNames(['en'], { type: 'region' });

/** Human-readable country name for a Search Console alpha-3 code. */
export function countryName(code3: string): string {
  const iso2 = ISO3_TO_ISO2[code3.toLowerCase()];
  if (!iso2) return code3.toUpperCase();
  try {
    return display.of(iso2.toUpperCase()) ?? iso2.toUpperCase();
  } catch {
    return iso2.toUpperCase();
  }
}
