// Optional checks for selected public archives. Only URLs from existing
// articles on these HTTPS origins qualify. Never request a URL from a report
// fed back on stdin, nor follow redirects or load embedded resources.
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {skyByURL,extractTable} from './horizons.mjs';

const universityPapers=new Map([
  ['pearl.plymouth.ac.uk',/^\?article=\d+&context=(?:bms|gees)-research$/],
  ['scholarworks.boisestate.edu',/^\?article=\d+&context=chem_facpubs$/],
  ['digitalcommons.chapman.edu',/^\?article=\d+&context=psychology_articles$/],
  ['scholarship.claremont.edu',/^\?article=\d+&context=pitzer_fac_pub$/]
]);
// The two viewer pages for Trinity O.9.39 load the same HTML shell.
// Check the public IIIF index, including both leaf numbers. Never load
// an image, a service URL, or any other link supplied by the index.
const deeVolume='MS-TRINITY-COLLEGE-O-00009-00039';
const deeManifest='https://cudl.lib.cam.ac.uk/iiif/'+deeVolume;
function hasDeeLeaves(bytes) {
  let data;
  try { data=JSON.parse(bytes.toString('utf8')); } catch { return false; }
  const canvases=data?.sequences?.[0]?.canvases;
  if(!Array.isArray(canvases)||typeof data.label!=='string'||!data.label.includes('O.9.39')||
     ![deeManifest,deeManifest.replace('https:', 'http:')].includes(data['@id'])) return false;
  return [[21,'1:17'],[271,'3:22r']].every(([page,label])=>{
    const canvas=canvases[page-1];
    return canvas?.label===label&&canvas['@id']===data['@id']+'/canvas/'+page&&
      canvas.images?.[0]?.resource?.['@id']==='https://images.lib.cam.ac.uk/iiif/'+deeVolume+
        '-000-'+String(page).padStart(5,'0')+'.jp2';
  });
}

// Public-domain volumes at the National Diet Library. The viewer is a
// JavaScript shell. Check all listed frames in one IIIF request per book.
const ndlBooks=new Map([
  ['759894',{title:'千里眼実験録',count:87}],
  ['951182',{title:'透視と念写',count:207}]
]);
const ndlIndex=id=>'https://dl.ndl.go.jp/api/iiif/'+id+'/manifest.json';
const ndlIndexes=new Map([...ndlBooks].map(([id,book])=>[ndlIndex(id),{id,...book}]));
function hasBookFrames(bytes,url,book){
  let data;
  try { data=JSON.parse(bytes.toString('utf8')); } catch { return false; }
  const frames=data?.sequences?.[0]?.canvases;
  const meta=label=>data?.metadata?.find(m=>m?.label===label)?.value;
  if(!Array.isArray(frames)||frames.length!==book.count||!Array.isArray(data.metadata)||
     data['@id']!==url||data.label!==book.title||meta('Persistent ID')!=='info:ndljp/pid/'+book.id||
     meta('Access Restrictions')!=='PDM') return false;
  const base=url.slice(0,-'manifest.json'.length);
  return frames.every((c,i)=>c?.label===String(i+1)&&c['@id']===base+'canvas/'+(i+1)&&
    c.images?.[0]?.resource?.['@id']===base+'R'+String(i+1).padStart(7,'0')+'/full/full/0/default.jpg');
}

const sources=[
  ['dl.ndl.go.jp',/^\/pid\/[1-9]\d{4,7}\/1\/[1-9]\d{0,4}$/],
  ['quackwatch.org',/^\/related\/(?:tt|ttresponse|ttdata)\/$/],
  ['cudl.lib.cam.ac.uk',new RegExp('^/view/'+deeVolume+'/(?:21|271)$')],
  ['mss-cat.trin.cam.ac.uk',/^\/Manuscript\/O\.9\.39$/],
  ['www.texascitytx.gov',/^\/(?:461\/Fire-on-the-Grandcamp|460\/The-Grandcamp-Arrives)$/],
  ['www.tshaonline.org',/^\/handbook\/entries\/[a-z0-9-]+$/],
  ['static.case.law',/^\/f2d\/[1-9]\d{0,2}\/cases\/\d{4}-\d{2}\.json$/],
  ['studio.m-anage.com',/^\/gsa\/20\d{2}(?:AM|NE|SE|NC|SC|CD|RM)\/webprogram\/Paper\d{5,6}\.html$/],
  ['archive.varsity.co.uk',/^\/[1-9]\d{2,3}\.pdf$/],
  ['pmc-oa-opendata.s3.amazonaws.com',/^\/PMC(?:9691824\.1\/bmjebm-2021-111846supp001\.pdf|13323591\.1\/JAH3-15-e049081-s002\.pdf|[1-9]\d{5,9}\.[1-9]\d?\/(?:ehp\d{4,6}\.s\d{3}\.codeanddata\.acco\.zip|41598_20\d{2}_\d{4,6}_MOESM[1-9]\d?_ESM\.docx|Data_Sheet_[1-9]\d?\.(?:DOCX|docx)))$/],
  ['www.nature.com',/^\/articles\/(?:s\d{5}-\d{3}-\d{4,5}-[a-z0-9]|hdy195(?:536|628)|23856|ncomms[1-9]\d{3,4}|nature(?:\d+|\.20\d\d\.\d{4,6})|d41586-\d{3}-\d{5}-[a-z0-9]|news\d{6}-\d+|\d{8}|\d{6}[a-z]\d?)(?:\.pdf)?$/],
  ['static-content.springer.com',/^\/esm\/art%3A10\.1038%2F(?:s(\d{5})-0(\d{2})-0([1-9]\d{3})-[a-z0-9]\/MediaObjects\/\1_20\2_\3_MOESM[1-9]\d?_ESM\.pdf|s41586-021-04222-7\/MediaObjects\/41586_2021_4222_MOESM4_ESM\.xlsx)$/],
  ['nzmj.org.nz',/^\/media\/pages\/journal\/vol-\d+-no-\d+\/([a-z0-9-]+)\/[a-f0-9]{10}-\d{10}\/\1\.pdf$/],
  ['www.ices.on.ca',/^\/publications\/journal-articles\/[a-z0-9-]+\/$/],
  ['www.darwinproject.ac.uk',/^\/view\/letters\/DCP-LETT-\d+$/],
  ['darwin-online.org.uk',/^\/content\/contentblock$/],
  ['people.wku.edu',/^\/charles\.smith\/wallace\/S\d+\.htm$/],
  ['www.nasonline.org',/^\/wp-content\/uploads\/\d{4}\/(?:0[1-9]|1[0-2])\/[a-z]+-[a-z]+(?:-[a-z])?\.pdf$/],
  ['www.harvardmagazine.com',/^\/2020\/04\/feature-vita-cecila-payne-gaposchkin$/],
  ['articles.adsabs.harvard.edu',/^\/pdf\/\d{4}(?:ASSB\.|ApJ\.\.|PASP\.|PA\.\.\.|JHA\.\.|LPSC\.|MNRAS)(?=[.\d]{9}[A-Z]$)\.{0,3}\d{1,4}\.{1,4}\d{1,4}[A-Z]$/],
  ['birkaportalen.historiska.se',/^\/wp-content\/uploads\/\d{4}\/(?:0[1-9]|1[0-2])\/(?:Stolpe\d{4}|Bok\d+)\.pdf$/],
  ['www.cambridge.org',/^\/(?:core\/journals\/cambridge-archaeological-journal\/article\/[a-z0-9]+(?:-[a-z0-9]+)*\/[A-F0-9]{32}|core\/services\/aop-cambridge-core\/content\/view\/S\d{7}[\dX]\d{8}|engage\/api-gateway\/coe\/assets\/orp\/resource\/item\/[a-f0-9]{24}\/original\/[a-z0-9]+(?:-[a-z0-9]+)*\.pdf)$/],
  ['static.cambridge.org',/^\/content\/id\/urn:cambridge\.org:id:article:(S\d{7}[\dX]\d{8})\/resource\/name\/\1sup\d{3}\.pdf$/],
  ['pompeiisites.org',/^\/(?:en\/(?:archaeological-site|comunicati)\/[a-z-]+\/|wp-content\/uploads\/E-Journal-Insula-10_def_2532024\.pdf)$/],
  ['damfailures.org',/^\/(?:case-study\/[a-z0-9-]+|sites\/default\/files\/wp-pdf\/(?:IR_St\.-Francis|120_Reassessment-of-the-St\.-Francis-Dam-Failure)\.pdf)$/],
  ['www.usbr.gov',/^\/ssle\/damsafety\/risk\/BestPractices\/Chapters\/[A-Z]\d+-[a-zA-Z0-9-]+\.pdf$/],
  ['iopscience.iop.org',/^\/article\/10\.1088\/1361-6498\/[a-z0-9]+\/pdf$/],
  ['www.chem.ucla.edu',/^\/~craigim\/pdfmanuals\/misc\/Lucent_researchreview\.pdf$/],
  ['jahis.law.nagoya-u.ac.jp',/^\/lawdb\/l\/\d{3}a\d{4}$/],
  ['www.fsc.go.jp',/^\/fsciis\/attachedFile\/download$/],
  ['www.srf.or.jp',/^\/(?:about\/about\.html|wordpress\/wp-content\/uploads\/2026\/06\/report2025_01\.pdf)$/],
  ['www.mext.go.jp',/^(?:\/a_menu\/jinzai\/fusei\/|\/b_menu\/houdou\/\d\d\/\d\d\/__icsFiles\/afieldfile\/\d{4}\/\d\d\/\d\d\/[\d_]+\.pdf$|\/content\/20\d{6}-mxt_kyokasyo01-\d{9}_\d+\.pdf$)/],
  ['www.caa.go.jp',/^\/(?:notice|policies)\//],
  ['www.jma.go.jp',/^\/jma\//],
  ['www.data.jma.go.jp',/^\/(?:eqev\/data\/higai\/higai-1995\.html|eqev\/data\/gaikyo\/monthly\/\d{6}\/\d{6}monthly\.pdf|eqev\/data\/study-panel\/eew-hyoka\/t\d\d\/\d{8}_siryou\d+\.pdf|env\/ozonehp\/(?:diag_o3hole_\d{4}\.html|report(\d{4})\/o3assessment\1\.pdf))$/],
  ['www.isas.jaxa.jp',/^\/topics\/\d{6}\.html$/],
  ['www.env.go.jp',/^\/(?:policy\/hakusyo\/[a-z]\d+\/\d+\.html|en\/focus\/docs\/files\/[\d-]+\.pdf|content\/\d{9}\.pdf|kijun\/oto2\.html)$/],
  ['www.courts.go.jp',/^\/assets\/hanrei\/hanrei-pdf-\d+\.pdf$/],
  ['www.pref.okinawa.jp',/^\/_res\/projects\/default_project\/_page_\/001\/\d{3}\/\d{3}\/r\d{2}_03_futenma\.pdf$/],
  ['nimd.env.go.jp',/^\/english\/qa\/$/],
  ['www.mhlw.go.jp',/^\/(?:stf\/shingi2\/(?:0000088825|0000070496)\.html|topics\/syokuchu\/06hassei\/xls\/jirei18\.xls|(?:toukei\/saikin\/hw\/jinkou|toukei\/itiran\/roudou\/monthly\/\d\d\/\d{4}p\/dl|file\/\d+-[a-zA-Z0-9-]+)\/[\w/-]+\.pdf)$/],
  ['www.mlit.go.jp',/^\/(?:(?:mizukokudo\/mizsei|policy\/shingikai)\/content\/\d{9}|road\/ir\/ir-council\/tunnel\/pdf\/\d{6}_houkoku)\.pdf$/],
  ['www.shugiin.go.jp',/^\/internet\/itdb_housei\.nsf\/html\/housei\/\d{14}\.htm$/],
  ['laws.e-gov.go.jp',/^\/api\/1\/lawdata\/\d{3}AC\d{10}$/],
  ['www.bousai.go.jp',/^\/jishin\/nankai\/yosoku\/pdf\/[\w-]+\.pdf$/],
  ['www.nihs.go.jp',/^\/tox\/history\.html$/],
  ['www.riken.jp',/^\/en\/news_pubs\/research_news\/pr\/(\d{4})\/\1\d{4}_\d+\/$/],
  ['www.jspaci.jp',/^\/uploads\/\d{4}\/\d\d\/kenkai_[a-zA-Z0-9]+\.pdf$/],
  ['www.aec.go.jp',/^\/kettei\/hakusho\/\d{4}\/pdf\/\d+\.pdf$/],
  ['www.aist.go.jp',/^\/Portals\/0\/resource_images\/aist_j\/information\/\d{6}_anken\d+\.pdf$/],
  ['www.jsps.go.jp',/^\/(?:j-kousei\/sochi\/\d{4}-\d+-\d+\.html|file\/storage\/j-kousei\/data\/rinri\.pdf)$/],
  ['www.scj.go.jp',/^\/ja\/info\/kohyo\/pdf\/kohyo-\d+-[a-z]\d{6}\.pdf$/],
  ['www.hokudai.ac.jp',/^\/news\/pdf\/\d{6}_news\.pdf$/],
  ['www.kyoto-u.ac.jp',/^\/(?:sites\/default\/files\/embed\/[a-z_]+\d{6}\.pdf|uni_int\/kitei\/reiki_honbun\/\w+\.html)$/],
  ['www.kmu.ac.jp',/^\/research\/discipline\/organization\/\w+-att\/report\d{8}\.pdf$/],
  ['www.seigakuin-univ.ac.jp',/^\/uploads\/\d{4}\/\d{2}\/surveyresultsreport\d{6}\.pdf$/],
  ['www.iwanami.co.jp',/^\/news\/n\d+\.html$/],
  ['ds0n.cc.yamaguchi-u.ac.jp',/^\/~ken-san\/fuseiboushi\/kisoku\.pdf$/],
  ['catalog.lib.kyushu-u.ac.jp',/^\/opac_download_md\/\d+\/p\d+\.pdf$/],
  ['nipr.repo.nii.ac.jp',/^\/(?:record\/\d+\/files\/KJ\d+\.pdf|records\/\d+)$/],
  ['ndlsearch.ndl.go.jp',/^\/books\/R\d+-I\d+$/],
  ['www.kyoshin.bosai.go.jp',/^\/ja\/knetascii\/$/],
  ['www.pref.toyama.jp',/^\/documents\/\d+\/[a-z_-]+\d{4}\.pdf$/],
  ['www.jstage.jst.go.jp',/^\/article\/(?:(?:jjpsy|jaesjb|jaem|jjseg1960|jriet1972|seikatsueisei1957|jhs|oleoscience|bunsekikagaku|yukigoseikyokaishi|membrane|ase1911|jaqua1957|chitoka|geosocabst|pacjpa|jfw|shokueishi|mibyou1998|cookeryscience|fiber1968|kobunshi1952|pjab1945|cgafa|cytologia1929|jsppj|driftological|jhej1951|synth|jgeography|jaqua|ajscs)\/(\d+)\/\d+\/\1_[a-zA-Z0-9_.]+|geosoc\/(\d+)\/Supplement\/\2_\d{4}\.\d+)\/(?:_pdf(?:\/-char\/ja)?|_article\/-char\/ja\/?)$/],
  ...Array.from(universityPapers.keys(),host=>[host,/^\/cgi\/viewcontent\.cgi$/]),
  ['pure.bond.edu.au',/^\/ws\/files\/149049346\/AM_Corrigendum_Supports_Therapeutic_Contribution_of_Acupoint_Tapping\.pdf$/],
  ['jyx.jyu.fi',/^\/bitstreams\/dcaa73a4-311c-4190-8849-fad1e1187362\/download$/],
  ['spiral.imperial.ac.uk',/^\/server\/api\/core\/bitstreams\/909f319a-d291-4d70-85b1-2312aad737dc\/content$/],
  ['he02.tci-thaijo.org',/^\/index\.php\/sirirajmedj\/article\/download\/\d+\/\d+$/],
  ['www.biochemia-medica.com',/^\/assets\/images\/upload\/xml_tif\/[A-Za-z0-9_-]+\.pdf$/],
  ['jtsb.mlit.go.jp',/^\/(?:railway|aircraft|ship|jtsb|kaisetsu|fukuchiyama)\//],
  ['kokkai.ndl.go.jp',/^\/txt\/[A-Z0-9]+\/\d+\/?$/i],
  ['www.ktv.jp',/^\/corp\/history\/$/],
  ['www.bmj.com',/^\/content\/(?:349\/bmj\.g7346\/T2|bmj\/suppl\/2004\/12\/16\/329\.7480\.1450\.DC1\/harlow\.pdf)$/],
  ['www.kokusen.go.jp',/^\/(?:news\/data\/n-20\d{6}_\d+\.html|pdf\/n-20\d{6}_\d+\.pdf)$/],
  ['www.bpo.gr.jp',/^\/(?:wordpress\/wp-content\/themes\/codex\/pdf\/kensyo\/determination\/\d{4}\/\d+\/dec\/\d+\.pdf)?$/],
  ['www-sk.icrr.u-tokyo.ac.jp',/^\/sk\/(?:neutrino\/kajita\/vibration|about\/research)\/$/],
  ['www.ntsb.gov',/^\/(?:investigations\/|safety\/safety-recs\/recletters\/A-15-019-026\.pdf$)/],
  ['www.osti.gov',/^\/(?:biblio|servlets\/purl)\/\d+$/],
  ['www.nist.gov',/^\/pml\/(?:[a-z-]+|fall-parity\/reversal-parity-law-nuclear-physics)$/],
  ['www.grassley.senate.gov',/^\/news\/news-releases\/[a-z0-9-]+$/],
  ['www.energy.gov',/^\/science\/doe-explains[a-z-]+$/],
  ['tile.loc.gov',/^\/storage-services\/(?:master\/gdc\/gdcebookspublic\/(?:\d\d\/){5}(\d{10})\/\1|service\/ll\/usrep\/(usrep\d{3})\/(\2\d{3})\/\3)\.pdf$/],
  ['www.fbi.gov',/^\/(?:(?:news\/press-releases|how-we-can-help-you)\/[a-z0-9-]+|file-repository\/laboratory\/second-governor-letter-061016\.pdf)$/],
  ['www.hhs.gov',/^\/(?:ohrp\/regulations-and-policy\/(?:belmont-report\/read-the-belmont-report|regulations\/45-cfr-46\/common-rule-subpart-c)\/index\.html|about\/agencies\/dab\/decisions\/alj-decisions\/\d{4}\/alj-cr\d+\/index\.html)$/],
  ['www.justice.gov',/^\/(?:(?:archives\/)?opa\/pr\/[a-z0-9-]+|archives\/opa\/press-release\/file\/924436\/dl)$/],
  ['oig.justice.gov',/^\/sites\/default\/files\/archive\/(?:special\/(?:s\d+\/exec|s1105)|reports\/2014\/e1404)\.pdf$/],
  ['nij.ojp.gov',/^\/topics\/articles\/[a-z-]+$/],
  ['wwwnc.cdc.gov',/^\/eid\/article\/\d+\/\d+\/pdfs\/\d+-\d+\.pdf$/],
  ['www.calbar.ca.gov',/^\/(?:Portals|sites\/default\/files\/portals)\/0\/documents\/ethics\/[a-zA-Z-]+\.pdf$/],
  ['www.waterboards.ca.gov',/^\/(?:losangeles\/water_issues\/programs\/ust\/|board_decisions\/adopted_orders\/water_quality\/(?:1985\/wq1985_01|1987\/wq1987_03)\.pdf)$/],
  ['wsdot.wa.gov',/^\/TNBhistory\/[a-z-]+\.htm$/],
  ['founders.archives.gov',/^\/documents\/[a-zA-Z]+\/[\d-]+$/],
  ['csl.noaa.gov',/^\/assessments\/ozone\/\d{4}\/(?:twentyquestions|executivesummary)\/$/],
  ['oceanexplorer.noaa.gov',/^\/expedition-feature\/19biolum-logs-jun(?:11|20)\/$/],
  ['eclipse.gsfc.nasa.gov',/^\/(?:transit\/catalog\/(?:Venus|Mercury)Catalog|SEhelp\/dates|SEsaros\/SEsaros\d{3})\.html$/],
  ['pwg.gsfc.nasa.gov',/^\/stargaze\/\w+\.htm$/],
  ['journals.aps.org',/^\/reports\/(?:lucentrep\.pdf|lucentreport\.html)$/],
  ['www.nationalacademies.org',/^\/(?:read\/\d+\/chapter\/\d+|news\/[a-z0-9-]+)$/],
  ['pubs.usgs.gov',/^\/gip\/dynamic\/[a-z]+\.html$/],
  ['www.osha.gov',/^\/(?:laws-regs\/(?:federalregister\/\d{4}-\d\d-\d\d|regulations\/standardnumber\/1910\/1910\.1017)|publications\/hib\d+)$/],
  ['www.cdc.gov',/^\/(?:tuskegee\/about\/(?:index|timeline)\.html|mmwr\/preview\/mmwrhtml\/\d+\.htm|mmwr\/PDF\/wk\/mm\d{4}\.pdf|vaccine-safety\/historical-concerns\/index\.html|niosh\/bulletin\/\d{4}\/[a-z-]+\.html)$/],
  ['acmelab.yale.edu',/^\/sites\/default\/files\/1996_automaticity_of_social_behavior\.pdf$/],
  ['www.atsdr.cdc.gov',/^\/(?:HAC\/hair_analysis\/hairanalysis|toxprofiles\/tp\d+(?:-c\d+)?|toxfaqs\/tfacts\d+)\.pdf$/],
  ['www.accessdata.fda.gov',/^\/(?:cdrh_docs\/pdf(\d\d)\/P\1\d{4}B\.pdf|drugsatfda_docs\/label\/20\d\d\/\d{6}(?:s\d{3}){0,3}lbl\.pdf)$/],
  ['clinicaltrials.gov',/^\/api\/v2\/studies\/NCT\d{8}$/],
  ['en.irct.ir',/^\/trial\/86685$/],
  ['cris.nih.go.kr',/^\/cris\/search\/detailSearch\.do$/],
  ['trialsearch.who.int',/^\/Trial2\.aspx$/],
  ['biolincc.nhlbi.nih.gov',/^\/(?:studies\/[a-z0-9_]+\/|media\/studies\/cast\/Analysis_Notes\.pdf)$/],
  ['safetosleep.nichd.nih.gov',/^\/campaign\/history$/],
  ['www.nlm.nih.gov',/^\/exhibition\/[a-z-]+\/index\.html$/],
  ['yoda.yale.edu',/^\/(?:medtronic-systematic-reviews\/|wp-content\/uploads\/\d{4}\/\d\d\/(?:OHSU|York)-rhBMP-2-Final-Report\.pdf)$/],
  ['www.asha.org',/^\/policy\/(?:ps|tr)\d{4}-\d{5}\/$/],
  ['www.endocrine.org',/^\/patient-engagement\/endocrine-library\/[a-z-]+$/],
  ['www.psychologicalscience.org',/^\/news\/releases\/[a-z0-9-]+\.html$/],
  ['www.fda.gov',new RegExp('^/(?:'+[
    'drugs/fraudulent-products/fda-warns-about-heavy-metal-poisoning-associated-certain-unapproved-ayurvedic-drug-products',
    'news-events/press-announcements/[a-z0-9-]+',
    'cosmetics/cosmetics-news-events/fda-releases-data-agencys-2023-testing-talc-containing-cosmetic-products-asbestos',
    'consumers/consumer-updates/breast-cancer-screening-thermogram-no-substitute-mammogram',
    'inspections-compliance-enforcement-and-criminal-investigations/warning-letters/(?:total-thermal-imaging-inc-567742-02222019|colloidal-vitality-llcvital-silver-604885-03062020)',
    'safety/recalls-market-withdrawals-safety-alerts/mcdaniel-life-line-llc-issues-voluntary-worldwide-recall-indian-herb',
    'regulatory-information/search-fda-guidance-documents/cpg-sec-370100-cytotoxic-testing-allergic-diseases',
    'files/about%20fda/published/[\\w-]+\\.pdf|about-fda/fda-history-exhibits/[a-z-]+|cosmetics/cosmetic-ingredients/[a-z-]+|media/\\d+/download',
  ].join('|')+')$')],
  ['www-pub.iaea.org',/^\/MTCD\/[Pp]ublications\/PDF\/[\w-]+\.pdf$/],
  ['pub.iaea.org',/^\/MTCD\/Publications\/PDF\/(?:[\w-]|%20)+\.pdf$/],
  ['www.imo.org',/^\/en\/(?:OurWork\/Environment\/Pages|ourwork\/environment\/pages)\/[a-zA-Z-]+\.aspx$/],
  ['wwwcdn.imo.org',/^\/localresources\/en\/KnowledgeCentre\/IndexofIMOResolutions\/MEPCDocuments\/MEPC\.\d+%28\d+%29\.pdf$/],
  ['iris.who.int',/^\/server\/api\/core\/bitstreams\/[a-f0-9-]{36}\/content$/],
  ['environment.ec.europa.eu',/^\/topics\/[a-z-]+\/[a-z-]+_en$/],
  ['servizio-nazionale.protezionecivile.gov.it',/^\/it\/pagina-base\/[a-z-]+\/$/],
  ['www.accc.gov.au',/^\/(?:media-release\/[a-z0-9-]+|system\/files\/public-registers\/undertaking\/[\w-]+\.pdf)$/],
  ['chemicals.gov.in',/^\/bhopal-gas-leak-disaster$/],
  ['consumeraffairs.gov.in',/^\/public\/upload\/files\/(?:[a-zA-Z0-9_]|%20)+\.pdf$/],
  ['data.ontario.ca',/^\/dataset\/fish-contaminants$/],
  ['files.ontario.ca',/^\/moe_mapping\/downloads\/(?:metadata\/opendata\/[\w-]+\.pdf|2Water\/fish_contaminant_data\/Fish%20Contaminant%20Data%20\d{4}-\d{4}\.xlsx)$/],
  ['www.bankofengland.co.uk',/^\/(?:quarterly-bulletin\/\d{4}\/q[1-4]\/[a-z-]+|-\/media\/boe\/files\/quarterly-bulletin\/\d{4}\/[a-z-]+\.pdf)$/],
  ['www.povertyactionlab.org',/^\/(?:evaluation\/[a-z0-9-]+|sites\/default\/files\/research-paper\/(?:[\w-]|%20)+\.pdf)$/],
  ['www.socialscienceregistry.org',/^\/trials\/[1-9]\d*$/],
  ['epic.uchicago.in',/^\/(?:publication\/[a-z0-9-]+\/|wp-content\/uploads\/20\d\d\/(?:0[1-9]|1[0-2])\/[A-Za-z0-9-]+\.pdf)$/],
  ['europepmc.org',/^\/articles\/PMC[1-9]\d{0,9}$/],
  ['www.jameslindlibrary.org',/^\/(?:articles\/[a-z0-9-]+|[a-z-]+-\d{4})\/$/],
  ['jameslindlibrary.org',/^\/wp-data\/uploads\/\d{4}\/\d\d\/[a-zA-Z0-9-]+\.pdf$/],
  ['iiif.wellcomecollection.org',/^\/pdf\/b\d{7}[\dx]$/],
  ['www.rcpe.ac.uk',/^\/heritage\/heritage-blog\/[a-z-]+$/],
  ['www.publichealth.columbia.edu',/^\/news\/[a-z0-9-]+$/],
  ['www.gutenberg.org',/^\/(?:cache\/epub\/(\d+)\/pg\1(?:\.txt|-images\.html)|files\/(\d+)\/\2-h\/\2-h\.htm)$/],
  ['www.faa.gov',/^\/(?:lessons_learned\/transport_airplane\/accidents\/[A-Z0-9-]+\/?|sites\/faa\.gov\/files\/(?:[\w-]+|2022-08\/(?:Final_JATR_Submittal_to_FAA_Oct_2019|737_RTS_Summary)|2022-10\/G-ALYP_Report_0|2022-11\/(?:AD2010_0262_0|AD2010-0242CN|EASA_AD_2010-0262-CN_1))\.pdf)$/],
  ['www.imf.org',/^\/(?:en\/Publications\/WP\/Issues\/\d{4}\/\d\d\/\d\d\/[a-zA-Z0-9-]+|-\/media\/websites\/imf\/imported-full-text-pdf\/external\/pubs\/ft\/wp\/20(\d\d)\/_wp\1\d{1,3}\.pdf)$/],
  ['www.sec.gov',/^\/(?:files\/litigation\/admin\/\d{4}\/ia-\d+\.pdf|newsroom\/press-releases\/\d{4}-\d+)$/],
  ['www.unscear.org',/^\/unscear\/en\/areas-of-work\/[a-z-]+\.html$/],
  ['www.hse.gov.uk',/^\/(?:comah\/sragtech\/case\w+\.htm|statistics\/assets\/docs\/mesothelioma\.pdf)$/],
  ['weather.metoffice.gov.uk',/^\/learn-about\/weather\/case-studies\/[a-z-]+$/],
  ['www.aafp.org',/^\/afp\/2018\/1015\/p525$/],
  ['www.aor.org.uk',/^\/home\/about-us\/what-is-reflexology\/$/],
  ['njl-admin.nihr.ac.uk',/^\/document\/download\/2004189$/],
  ['smw.ch',/^\/index\.php\/smw\/article\/download\/1167\/1218$/],
  ['www.nice.org.uk',/^\/guidance\/(?:ta\d+|cg(?:116|170)\/chapter\/Recommendations)$/],
  ['www.griffith.ox.ac.uk',/^\/discoveringTut\/journals-and-diaries\/season-\d+\/(?:diary|mace|journal)\.html$/],
  ['www.newtonproject.ox.ac.uk',/^\/view\/texts\/normalized\/NATP\d+$/],
  ['www.icheme.org',/^\/media\/\d+\/[a-z-]+\.pdf$/],
  ['www.nhm.ac.uk',/^\/discover\/(?:news\/\d{4}\/[a-z]+\/)?[a-z-]+\.html$/],
  ['www.gov.uk',/^\/(?:raib-reports\/[a-z0-9-]+\/?|government\/statistics\/measuring-tax-gaps\/3-tax-gaps-excise-including-alcohol-tobacco-and-oils|government\/publications\/([a-z0-9-]+)\/\1)$/],
  ['publications.parliament.uk',/^\/pa\/cm\d{6}\/cmselect\/cmsctech\/(\d+)\/\1\.pdf$/],
  ['www.legislation.gov.uk',/^\/(?:ukpga\/2024\/14\/enacted|(?:uksi|wsi)\/\d{4}\/\d+\/made|eur\/2013\/485\/pdfs\/eur_20130485_adopted_en\.pdf|eudr\/(\d{4})\/(\d\d)\/pdfs\/eudr_(?:\1)00\2_adopted_en\.pdf|ukpga\/Edw7\/8\/(\d\d)\/pdfs\/ukpga_190800\3_en\.pdf)$/],
  ['www.inrae.fr',/^\/actualites\/[a-z0-9-]+$/],
  ['www.cirad.fr',/^\/dans-le-monde\/nos-directions-regionales\/[a-z-]+\/actualites\/[a-z0-9-]+$/],
  ['assets.publishing.service.gov.uk',/^\/media\/[a-f0-9]{24}\/(?:R[\w-]+|COMARE_17th_Report|02_2022_Carmont|Ecigarettes_an_evidence_update_A_report_commissioned_by_Public_Health_England_FINAL)\.pdf$/],
  ['evostc.state.ak.us',/^\/(?:status-of-restoration\/[a-z-]+\/|media\/\d+\/[\w.-]+\.pdf)$/],
  ['ori.hhs.gov',/^(?:\/(?:content\/)?case-summary-|\/(?:[a-z]+_notice|education\/products\/RIandImages\/guidelines\/guideline_\d+\.html)$)/],
  ['www.govinfo.gov',/^\/content\/pkg\/(?:(FR-\d{4}-\d\d-\d\d)\/(?:pdf\/(?:\d{4}-\d+|\1)\.pdf|html\/(?:\d{4}|[A-Z0-9]{2})-\d+\.htm)|(STATUTE-\d+)\/pdf\/\2-Pg\d+\.pdf|FR-19(\d\d)-\d\d-\d\d\/pdf\/\3-\d+\.pdf|(USCOURTS-ca2-22-02057)\/pdf\/\4-0\.pdf|(USCOURTS-pamd-4_04-cv-02688)\/pdf\/\5-12\.pdf|(USCOURTS-ilnd-1_03-cv-03578)\/pdf\/\6-2\.pdf)$/],
  ['www.ftc.gov',/^\/(?:(?:news-events|legal-library)\/|system\/files\/ftc_gov\/pdf\/[\w.-]+\.pdf$|sites\/default\/files\/documents\/(?:cases\/\d{4}\/\d\d\/[a-z0-9]+|reports_annual\/annual-report-(\d{4})\/ar\1_\d+)\.pdf$|system\/files\/documents\/commission_decision_volumes\/volume-(\d{1,3})\/vol\2\.pdf$)/],
  ['www.cancer.gov',/^\/about-cancer\/(?:treatment\/cam\/hp|causes-prevention\/risk\/hormones|screening(?:\/research)?)\/[a-z-]+$/],
  ['www.nccih.nih.gov',/^\/health\/[a-z-]+$/],
  ['www.who.int',/^\/(?:news-room\/fact-sheets\/detail\/[a-z-]+|news\/item\/11-12-2025-statement-gacvs-vaccines-autism)$/],
  ['www.nobelprize.org',/^\/(?:prizes\/|uploads\/\d{4}\/\d{2}\/[\w.-]+\.pdf$)/],
  ['www.nasa.gov',/^\/(?:history\/[\w\/-]+\.html?|history\/[a-z0-9-]+\/|science-research\/heliophysics\/[a-z0-9-]+\/|wp-content\/uploads\/static\/history\/[\w\/-]+\.pdf|wp-content\/uploads\/2015\/01\/149414main_Genesis_MIB\.pdf|mission\/sts-\d+\/)$/],
  ['ntrs.nasa.gov',/^\/(?:citations\/\d+|api\/citations\/(\d+)\/downloads\/\1\.pdf)$/],
  ['discovery.larc.nasa.gov',/^\/(?:pdf_files|discovery\/PDF_FILES)\/\w+\.pdf$/],
  ['astrobiology.nasa.gov',/^\/news\/[a-z0-9-]+\/$/],
  ['curator.jsc.nasa.gov',/^\/antmet\/mmc\/[a-z0-9]+\.pdf$/],
  ['www.eso.org',/^\/public\/(?:news\/eso\d+(?:-[a-z0-9-]+)?\/|archives\/releases\/sciencepapers\/(eso\d{4})\/\1[a-z]\.pdf)$/],
  ['www.esa.int',/^\/(?:media-advisories\/news-media\/media\/media-advisories|articles\/about-us\/directorates\/(?:science\/[a-z-]+|earth-observation-programmes))\/[a-z0-9-]+$/],
  ['oceanservice.noaa.gov',/^\/(?:education\/tutorial_tides|facts)\/\w+\.html$/],
  ['nvlpubs.nist.gov',/^\/nistpubs\/(?:ir\/\d{4}|Legacy\/IR)\/[\w.-]+\.pdf$/],
  ['science.nasa.gov',/^\/[a-z0-9-]+\//],
  ['ssd.jpl.nasa.gov',/^\/horizons\/manual\.html$/],
  ['www.epa.gov',/^\/(?:sites\/default\/files\/\d{4}-\d{2}\/documents\/[\w-]+\.pdf$|system\/files\/documents\/\d{4}-\d{2}\/[\w-]+(?:%20[\w-]+)*\.pdf$|(?!(?:sites|system)\/)[a-z0-9-]+\/)/],
  ['www.eea.europa.eu',/^\/(?:en\/analysis\/)?publications\//],
  ['plato.stanford.edu',/^\/entries\/[a-z0-9-]+\/?$/],
  ['web.stanford.edu',/^\/class\/archive\/cs\/cs240\/cs240\.1236\/old\/sp2014\/readings\/therac-25\.pdf$/],
  ['opentextbc.ca',/^\/physicalgeology2ed\/chapter\/[a-z0-9-]+\/$/],
  ['www.library.hbs.edu',/^\/hc\/hawthorne\/\d\d\.html$/],
  ['evolution.berkeley.edu',/^\/the-history-of-evolutionary-thought\/[a-z0-9-]+\/[a-z-]+\/$/],
  ['undsci.berkeley.edu',/^\/wp-content\/uploads\/\d{4}\/\d\d\/[a-z_]+\.pdf$/],
  ['davidcard.berkeley.edu',/^\/papers\/[a-z-]+\.pdf$/],
  ['archive.org',/^\/(?:details\/(?:[\w-]+|india\.history\.resource\.86166)(?:\/page\/n?\d+\/mode\/[12]up)?|download\/(?:in\.ernet\.dli\.2015\.52894\/2015\.52894\.Quarterly-Journal-Of-Microscopical-Science--Vol-8|in\.ernet\.dli\.2015\.212833\/2015\.212833\.Stellar-Atmospheres|[\w-]+\/[\w-]+|(\d{9}|\d{8}R)\.nlm\.nih\.gov\/\1|jbc\.bj\.uj\.edu\.pl\.(NDIGSTDR\d{6})\/\2(?:_text)?)\.pdf|details\/(micro_IA\d{8}_\d{4})\/\3%20\d{2}\.%20Volume%20[IVX]{1,7}(?:%20)?\/page\/n?\d{1,6}\/mode\/[12]up)$/],
  ['journals.openedition.org',/^\/bibnum\/\d+$/],
  ['eprints.gla.ac.uk',/^\/(\d+)\/\d+\/\1\.pdf$/],
  ['research-information.bris.ac.uk',/^\/ws\/files\/\d+\/[\w-]+\.pdf$/],
  ['pure.rug.nl',/^\/ws\/files\/\d+\/[\w-]+\.pdf$/],
  ['pure.au.dk',/^\/ws\/files\/\d+\/10\.\d{4,9}_[\w-]+\.pdf$/],
  ['open.uct.ac.za',/^\/server\/api\/core\/bitstreams\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/content$/],
  ['www.sahumanities.org',/^\/index\.php\/sah\/article\/download\/\d+\/\d+$/],
  ['fundacionmonteverde.cl',/^\/(?:repositorio\/|wp-content\/uploads\/20\d\d\/(?:0[1-9]|1[0-2])\/[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.pdf)$/],
  ['www.tilburguniversity.edu',/^\/sites\/default\/files\/download\/(?:[\w-]|%20)+\.pdf$/],
  ['www.plymouth.ac.uk',/^\/news\/[a-z0-9-]+$/],
  ['www.econstor.eu',/^\/bitstream\/10419\/\d+\/\d+\/\d+\.pdf$/],
  ['opportunityinsights.org',/^\/wp-content\/uploads\/\d{4}\/\d\d\/[\w-]+\.pdf$/],
  ['edepot.wur.nl',/^\/\d+$/],
  ['escholarship.org',/^\/content\/(qt[a-z0-9]{8})\/\1\.pdf$/],
  ['publikationen.bibliothek.kit.edu',/^\/\d{10}\/\d+$/],
  ['aclanthology.org',/^\/(?:\d{4}\.[a-z0-9-]+\.\d+|[A-Z]\d{2}-\d{4})(?:\/|\.pdf)$/],
  ['proceedings.neurips.cc',/^\/paper_files\/paper\/\d{4}\/file\/[0-9a-f]{32}-Paper\.pdf$/],
  ['economics.mit.edu',/^\/sites\/default\/files\/(?:2022-08\/nejmp1609533|publications\/spandana_Mar14_final)\.pdf$/],
  ['dam-prod.media.mit.edu',/^\/x\/\d{4}\/\d\d\/\d\d\/[A-Z]+-\d\d_paper_\d+\.pdf$/],
  ['dspace.mit.edu',/^\/(?:entities\/publication\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|server\/api\/core\/bitstreams\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/content)$/],
  ['blogs.microsoft.com',/^\/(?:blog|on-the-issues)\/\d{4}\/\d\d\/\d\d\/[a-z0-9-]+\/$/],
  ['learn.microsoft.com',/^\/en-us\/azure\/ai-services\/face\/[a-z-]+$/],
  ['blogs.bing.com',/^\/search-quality-insights\/\d{4}\/\d{1,2}\/[A-Za-z0-9-]+\/$/],
  ['www.anthropic.com',/^\/research\/[a-z0-9-]+$/],
  ['proceedings.mlr.press',/^\/v\d+\/([a-z0-9]+)\/\1\.pdf$/],
  ['www.jmlr.org',/^\/papers\/volume\d+\/(\d+-\d+)\/\1\.pdf$/],
  ['www-users.cse.umn.edu',/^\/~arnold\/disasters\/[a-z0-9]+\.html$/],
  ['home.cern',/^\/(?:science\/accelerators\/[a-z-]+|opera-experiment-[a-z-]+\/)$/],
  ['phys-astro.sonoma.edu',/^\/brucemedalists\/[a-z-]+$/],
  ['sites.astro.caltech.edu',/^\/~srk\/Ay\d+\/Lecture\d+\/[a-zA-Z0-9]+\.pdf$/],
  ['humanorigins.si.edu',/^\/evidence\/human-fossils\/(?:fossils|species)\/[a-z-]+$/],
  ['embryo.asu.edu',/^\/pages\/[a-z0-9-]+$/],
  ['www.aaaai.org',/^\/tools-for-the-public\/conditions-library\/allergies\/[a-z-]+$/],
  ['www.thyroid.org',/^\/american-thyroid-association-statement-on-[a-z-]+\/$/],
  ['www.icmje.org',/^\/(?:recommendations\/browse\/[a-z-]+\/[a-z-]+\.html|icmje-recommendations\.pdf)$/],
  ['aapor.org',/^\/standards-and-ethics\/[a-z-]+\/$/],
  ['mathshistory.st-andrews.ac.uk',/^\/(?:Biographies|HistTopics)\//],
  ['digital.csic.es',/^\/bitstream\/10261\/\d+\/\d+\/[A-Za-z0-9_-]+\.pdf$/],
  ['www.orau.org',/^\/health-physics-museum\/collection\/radioactive-quack-cures\/[a-z-]+\/[a-z-]+\.html$/],
  ['sites.pitt.edu',/^\/~jdnorton\/(?:papers\/(?:[a-z-]+|Phys_Content_Gen_Cov)\.pdf|teaching\/HPS_\d{4}\/chapters\/[\w-]+\/[\w-]+\/index\.html)$/],
  ['en.wikisource.org',/^\/wiki\/[A-Za-z][A-Za-z0-9_-]+$/],
  ['www.gsj.jp',/^\/data\/actfault-eq\/h21seika\/pdf\/namegaya\.pdf$/],
  ['www.nhlbi.nih.gov',/^\/health\/heart\/blood-flow$/],
  ['ndownloader.figshare.com',/^\/files\/[1-9]\d+$/],
  ['www.bto.org',/^\/(?:learn\/about-birds\/birdfacts\/swallow|get-involved\/volunteer\/projects\/bird-ringing-scheme\/about-ringing\/history-ringing)$/],
  ['www.db-thueringen.de',/^\/servlets\/MCRFileNodeServlet\/dbt_derivate_\d{8}\/10\.1177_\d{17}\.pdf$/],
  ['www6.slac.stanford.edu',/^\/news\/20\d\d-\d\d-\d\d-[a-z0-9-]+$/],
  ['www.pref.fukushima.lg.jp',/^\/uploaded\/attachment\/\d{6}\.pdf$/],
  ['uspstf.ahrq.gov',/^\/uspstf\/recommendation\/[a-z0-9-]+$/],
  ['www.chiropractic.org',/^\/(?:immune-function-and-chiropractic-what-does-the-evidence-provide-revised|new-study-unveils-relationship-between-chiropractic-care-and-immune-response)\/$/],
  ['discovery.ucl.ac.uk',/^\/id\/eprint\/\d+\/\d+\/tc-\d{4}-\d+\.R\d+_Proof_hi\.pdf$/],
  ['treaties.un.org',/^\/doc\/Publication\/UNTS\/Volume%20(?:1302\/volume-1302-I-21623|1480\/volume-1480-I-25247)-English\.pdf$/],
  ['www.nies.go.jp',/^\/gio\/archive\/nir\/(?:jqjm1000001v3c7t-att\/NIR-JPN-2023|qu9bd60000050ys2-att\/NID-JPN-2026)-v3\.0_J_gioweb\.pdf$/],
  ['semspub.epa.gov',/^\/work\/02\/704674\.pdf$/],
  ['api.parliament.uk',/^\/historic-hansard\/(?:written-answers\/1953\/jan\/21\/hospitals-deaths-and-admissions|commons\/(?:1934\/nov\/15\/industrial-diseases-asbestosis|1955\/feb\/04\/clean-air-bill|1986\/oct\/24\/food-protection|1967\/jul\/10\/asbestos-regulations))$/],
  ['www.dfo-mpo.gc.ca',/^\/fisheries-peches\/decisions\/fm-(?:2024-gp\/atl-30|2025-gp\/atl-20|2026-gp\/atl-32)-eng\.html$/],
  ['publications.gc.ca',/^\/site\/eng\/9\.(?:610673|942219|963381|926585)\/publication\.html$/],
  ['pure.iiasa.ac.at',/^\/id\/eprint\/7368\/1\/IR-04-082\.pdf$/],
  ['repository.library.noaa.gov',/^\/view\/noaa\/62878\/noaa_62878_DS1\.pdf$/],
  ['www.gla.ac.uk',/^\/news\/archiveofnews\/2024\/june\/headline_1086643_en\.html$/],
  ['bhi.co.uk',/^\/wp-content\/uploads\/(?:2020\/12\/BHI-Antikythera-Mechanism-Evidence-of-a-Lunar-Calendar|2024\/06\/07-HJJuly24-AOTM-2)\.pdf$/],
  ['papers.ssrn.com',/^\/sol3\/papers\.cfm$/],
  ['journals.plos.org',/^\/plos(?:medicine|one|compbiol)\/article(?:\/(?:file|comment))?$/],
  ['www.huduser.gov',/^\/portal\/sites\/default\/files\/publications\/pdf\/MTOFHD_fullreport_v2\.pdf$/],
  ['www.ojp.gov',/^\/pdffiles1\/nij\/grants\/(?:304645|247180)\.pdf$/],
  ['cases.justia.com',/^\/texas\/court-of-criminal-appeals\/2018-wr-84-091-01\.pdf$/],
  ['doaj.org',/^\/api\/articles\/[a-f0-9]{32}$/],
  ['www.adep.jp',/^\/public\/img\/68\.pdf$/],
  ['openresearch-repository.anu.edu.au',/^\/items\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/],
  ['ora.ox.ac.uk',/^\/objects\/uuid:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/],
  ['food.ec.europa.eu',/^\/plants\/pesticides\/approval-active-substances-safeners-and-synergists\/renewal-approval\/neonicotinoids_en$/],
  ['researcharchive.lincoln.ac.nz',/^\/items\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/],
  ['www.iqwig.de',/^\/download\/a05-20c_abschlussbericht(?:_1-1)?_bupropion_mirtazapin_und_reboxetin_bei_depressionen\.pdf$/],
  ['faculty.washington.edu',/^\/agg\/pdf\/Gwald_Spang_Pratk_Esk_PsychSci_1991\.OCR\.pdf$/],
  ['www.gao.gov',/^\/assets\/hehs-95-141\.pdf$/],
  ['www.princeton.edu',/^\/~ota\/disk2\/1990\/9044\/9044\.PDF$/],
  ['ejm.copernicus.org',/^\/articles\/36\/123\/2024\/ejm-36-123-2024\.pdf$/],
  ['animaldiversity.org',/^\/accounts\/Salamandra_salamandra\/$/],
  ['medlineplus.gov',/^\/ency\/article\/002404\.htm$/],
  ['www.propublica.org',/^\/article\/(?:how-we-analyzed-the-compas-recidivism-algorithm|technical-response-to-northpointe)$/],
  ['www.wicourts.gov',/^\/sc\/opinion\/DisplayDocument\.pdf$/],
  ['www.uscourts.gov',/^\/sites\/default\/files\/80_2_6_0\.pdf$/],
  ['www.inchem.org',/^\/documents\/ehc\/ehc\/ehc195\.htm$/],
  ['hdl.handle.net',/^\/11250\/[1-9]\d{5,6}$/],
  ['huggingface.co',/^\/andreas122001\/roberta-academic-detector\/blob\/[a-f0-9]{40}\/README\.md$/],
  ['www.judiciary.uk',/^\/wp-content\/uploads\/(?:2022\/07\/bates-v-post-office-judgment-1|2025\/06\/Ayinde-v-London-Borough-of-Haringey-and-Al-Haroun-v-Qatar-National-Bank)\.pdf$/],
  ['caselaw.nationalarchives.gov.uk',/^\/ewca\/crim\/\d{4}\/[1-9]\d{0,4}$/],
  ['www.postofficehorizoninquiry.org.uk',/^\/sites\/default\/files\/2025-07\/Post%20Office%20Horizon%20IT%20Inquiry%20Final%20Report%20Volume%201_0\.pdf$/],
  ['www.ombudsman.gov.au',/^\/__data\/assets\/pdf_file\/0022\/43528\/Report-Centrelinks-automated-debt-raising-and-recovery-system-April-2017\.pdf$/],
  ['www.judgments.fedcourt.gov.au',/^\/judgments\/Judgments\/fca\/single\/(20\d\d)\/\1fca\d{4}$/],
  ['stat.ethz.ch',/^\/R-manual\/R-devel\/library\/stats\/html\/(?:fisher\.test|p\.adjust)\.html$/],
  ['www.rba.gov.au',/^\/publications\/bulletin\/2018\/sep\/money-in-the-australian-economy\.html$/],
  ['www.aeaweb.org',/^\/conference\/2010\/retrieve\.php$/],
  ['www.fenimorefarm.org',/^\/explore\/$/],
  ['www.e-rara.ch',/^\/zut\/download\/pdf\/23964717$/],
  ['www.spektrum.de',/^\/kolumne\/johann-beringer-und-die-wuerzburger-luegensteine\/1734820$/],
  ['www.luegensteinmuseum-wuerzburg.com',/^\/ueber-die-luegensteine\/$/],
  ['devonian.stratigraphy.org',/^\/archive\/SDS-Newsletter-11\.pdf$/],
  ['palaeontologicalsociety.in',/^\/vol58_14\/11\.pdf$/],
  ['upload.wikimedia.org',/^\/wikiversity\/en\/1\/13\/The_Himalayan_fossil_hoax\.pdf$/],
  ['www.penn.museum',/^\/(?:about\/statements-and-policies\/morton-cranial-collection|documents\/MortonCommitteeReport\.pdf)$/],
  ['www.marxists.org',/^\/reference\/archive\/lysenko\/works\/1940s\/report\.htm$/],
  ['nhess.copernicus.org',/^\/articles\/(?:13\/91\/2013\/nhess-13-91-2013|15\/1061\/2015\/nhess-15-1061-2015)\.pdf$/],
  ['obamawhitehouse.archives.gov',/^\/sites\/default\/files\/microsites\/ostp\/PCAST\/pcast_forensic_science_report_final\.pdf$/],
  ['talkorigins.org',/^\/faqs\/(?:archaeopteryx\/forgery|mclean-v-arkansas|dover\/kitzmiller_v_dover_decision2?)\.html$/],
  ['law.justia.com',/^\/cases\/federal\/(?:district-courts\/new-york\/nysdce\/1:2022cv01461\/575368\/54\/|appellate-courts\/ca7\/07-1662\/07-1662-2008-01-03-opinion-2011-02-25\.html)$/],
  ['comptes-rendus.academie-sciences.fr',/^\/biologies\/item\/10\.1016\/j\.crvi\.2006\.03\.002\.pdf$/],
  ['www.ema.europa.eu',/^\/en\/documents\/product-information\/herceptin-epar-product-information_en\.pdf$/],
  ['roderic.uv.es',/^\/items\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/],
  ['authors.library.caltech.edu',/^\/records\/[a-z0-9]{5}-[a-z0-9]{5}(?:\/files\/(?:jgr[cd]\d+|Patterson_CC_1964|ANDpr33b)\.pdf)?$/],
  ['www.bco-dmo.org',/^\/dataset\/[1-9]\d{5,6}\/description$/],
  ['www.musictherapy.org.nz',/^\/journal\/2021-2\/$/],
  ['www.noaa.gov',/^\/news-release\/noaa-and-partners-find-smaller-than-anticipated-hypoxic-zone-in-gulf-of-america$/],
  ['cdn.coastalscience.noaa.gov',/^\/page-attachments\/Forecast\/2026GulfofAmericaHypoxiaOnePager\.pdf$/],
  ['www.iisd.org',/^\/ela\/(?:blog\/algal-blooms-matter|research_projects\/atmospheric-mercury)\/$/],
  ['gulfwatchalaska.org',/^\/monitoring\/lingering-oil\/lingering-oil-weathering-and-tracking\/$/],
  ['pure.mpg.de',/^\/rest\/items\/item_2098699_8\/component\/file_2098698\/content$/],
  ['briandeer.com',/^\/(?:mmr\/lancet-(?:paper\.htm|retraction\.pdf)|solved\/lancet-retraction-2010\.pdf)$/],
  ['web.mit.edu',/^\/6\.033\/2004\/wwwdocs\/papers\/(?:Therac_[1-5]|Side_bar_2)\.html$/],
  ['publications.iarc.who.int',/^\/Book-And-Report-Series\/Iarc-Monographs-On-The-Identification-Of-Carcinogenic-Hazards-To-Humans\/Tobacco-Smoke-And-Involuntary-Smoking-2004$/],
  ['theicct.org',/^\/wp-content\/uploads\/2021\/06\/WVU_LDDV_in-use_ICCT_Report_Final_may2014\.pdf$/],
  ['journal.iwc.int',/^\/index\.php\/jcrm\/article\/download\/(?:556\/281|427\/170|428\/171)$/],
  ['www.int-res.com',/^\/articles\/esr_oa\/n025p249\.pdf$/],
  ['lambda.gsfc.nasa.gov',/^\/(?:product\/cobe\/firas_monopole_spect\.html|data\/cobe\/firas\/monopole_spec\/firas_monopole_spec_v1\.txt)$/],
  ['news.nd.edu',/^\/news\/plastic-containers-can-contain-pfas-and-its-getting-into-food\/$/],
  ['www.ca5.uscourts.gov',/^\/opinions\/pub\/23\/23-60620-CV0\.pdf$/],
  ['www.ntvg.nl',/^\/artikelen\/onterechte-diagnose-lithiumintoxicatie-door-gebruik-van-bloedafnamebuizen-met-lithium$/],
  ['www.labcorp.com',/^\/tests\/007708\/lithium$/],
  ['ltd.aruplab.com',/^\/Tests\/Pub\/0090005$/],
  ['ojs.bibl.u-szeged.hu',/^\/index\.php\/suc\/article\/download\/46555\/44919$/],
  ['biotech.law.lsu.edu',/^\/cphl\/history\/reports\/tuskegee\/complete%20report\.pdf$/],
  ['clintonwhitehouse4.archives.gov',/^\/textonly\/New\/Remarks\/Fri\/19970516-898\.html$/],
  ['sitearchives.georgetown.edu',/^\/kie-pcsbi\/sites\/default\/files\/Ethically%20Impossible%20%28with%20linked%20historical%20documents%29%202\.7\.13\.pdf$/],
  ['hal.science',/^\/hal-\d{8}$/],
  ['www.lorentz.leidenuniv.nl',/^\/history\/Friedmann_archive\/(?:On_the_curvature_of_space\/Friedmann_translation\.txt|Friedmann_1922_letter_manuscript\/(?:Pages\/Friedmann_1922_b11|letter\/Pages\/Friedmann_May_June_1922_0)\.html)?$/],
  ['arxiv.org',/^\/(?:abs|html|pdf)\/(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?(?:\.pdf)?\/?$/i]
];
const paths=new Map(sources);
// The public file endpoint requires the item ID as well as the file ID.
// Verify each pair in the article record before adding it here.
const figshareItems=new Map([
  ['39493661',['22220453']],
  ['4141645',['2498770']],['3719563',['2086345']],
  ['43576896',['24742710']],['70706786',['34802492']],['5114980',['3277234']],
  ['24704428',['12967918']],['43957491',['24962187']],['69677571',['34078374']],
  ['4759240',['3053572']],['13184939',['7166573','xlsx']],['386019',['136146','xls']]
]);
const figshareRoot='https://api.figshare.com/v2/articles/';
// Neither of the two Hakuho Maru files has a permanent storage URL.
const cruiseReport='https://datadocs.bco-dmo.org/docs/302/geotraces/KH-09-5/data_docs/hakuhomaru_kh-09-5.pdf';
const cruiseCSV='https://datadocs.bco-dmo.org/dataset/831202/file/YVVZwrVhg5QMzw/Pb.csv';
const cruiseRecord='https://www.bco-dmo.org/dataset/831202/description';
const mitFile='88b0383f-44b7-44e8-a36b-22ada3cfd703';
const mitBundle='https://dspace.mit.edu/server/api/core/bundles/7bb540d3-2ceb-4b8d-87ac-9387ea30eef3/bitstreams';
if(paths.size!==sources.length) throw new Error('出典点検のホストが重複しています。同じホストのパスは一つにまとめてください');
function registryField(url) {
  if(url.startsWith('https://trialsearch.who.int/'))
    return {expected:new URL(url).searchParams.get('TrialID'),
      field:/<span id="DataList3_ctl\d+_TrialIDLabel">\s*([a-z0-9]+)\s*<\/span>/i};
  if(url.startsWith('https://en.irct.ir/'))
    return {expected:'IRCT20251007067537N1',field:/<strong>\s*(IRCT\d+N\d+)\s*<\/strong>/i};
  if(url.startsWith('https://cris.nih.go.kr/'))
    return {expected:'KCT0003002',field:/Registration Number\s*<\/th>\s*<td>\s*(KCT\d+)\s*<\/td>/i};
}
export function reportURL(raw) {
  if (skyByURL.has(raw)) return raw;
  if(raw===cruiseReport||raw===cruiseCSV) return cruiseRecord;
  let u;
  try { u=new URL(raw); } catch { return ''; }
  if (u.protocol!=='https:'||u.port||u.username||u.password||!paths.get(u.hostname)?.test(u.pathname)) return '';
  if(u.hostname==='europepmc.org') {
    if(u.search!=='?pdf=render') return '';
    return 'https://europepmc.org/api/getPdf?pmcid='+u.pathname.split('/')[2];
  } else if(u.hostname==='www.aeaweb.org') {
    if(u.search!=='?pdfid=460') return '';
  } else if(u.hostname==='www.wicourts.gov') {
    if(u.search!=='?content=pdf&seqNo=171690') return '';
  } else if(u.hostname==='trialsearch.who.int') {
    if(!/^\?TrialID=(?:IRCT\d{14}N[1-9]\d{0,3}|KCT\d{7}|ISRCTN\d{8}|NCT\d{8})$/.test(u.search)) return '';
  } else if(u.hostname==='cris.nih.go.kr') {
    if(u.search!=='?seq=11460&search_page=L&search_lang=E&lang=E') return '';
  } else if(universityPapers.has(u.hostname)) {
    if(!universityPapers.get(u.hostname).test(u.search)) return '';
  } else if(u.hostname==='papers.ssrn.com') {
    if(!/^\?abstract_id=[1-9]\d{0,9}$/.test(u.search)) return '';
  } else if(u.hostname==='journals.plos.org') {
    if(u.pathname.endsWith('/comment')) {
      if(u.pathname.startsWith('/ploscompbiol/')) return '';
      if(!/^\?id=10\.1371\/annotation\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(u.search)) return '';
    } else {
      const journal={plosone:'pone',plosmedicine:'pmed',ploscompbiol:'pcbi'}[u.pathname.split('/')[1]];
      const match=/^\?id=10\.1371\/journal\.(pmed|pone|pcbi)\.\d{7}(&type=printable)?$/.exec(u.search);
      if(!match||match[1]!==journal||
        Boolean(match[2])!==u.pathname.endsWith('/file')) return '';
    }
  } else if(u.hostname==='darwin-online.org.uk') {
    if(!/^\?basepage=1&itemID=F\d+&hitpage=1&viewtype=text$/.test(u.search)) return '';
  } else if(u.hostname==='www.fsc.go.jp') {
    if(!/^\?fileId=\d\d-\d{3}&retrievalId=cho\d{11}$/.test(u.search)) return '';
  } else if(u.hostname==='escholarship.org'&&u.search) {
    if(!/^\?t=[a-z0-9]{6}$/.test(u.search)) return '';
  } else if(u.hostname==='www.nature.com') {
    // Use the publisher's cookie-free URL. Never follow session redirects or store a temporary code.
    if(u.search && u.search!=='?error=cookies_not_supported') return '';
    u.search='?error=cookies_not_supported';
  } else if (u.hostname==='www.bpo.gr.jp'&&u.pathname==='/') {
    if(!/^\?p=\d+(?:&meta_key=\d{4})?$/.test(u.search)) return '';
  } else if(u.hostname==='jtsb.mlit.go.jp' && /^\/jtsb\/(?:railway|aircraft|ship)\/detail\.php$/.test(u.pathname)) {
    if (!/^\?id=\d+$/.test(u.search)) return '';
  } else if (u.search) return '';
  if(u.hostname==='cudl.lib.cam.ac.uk') return deeManifest;
  if(u.hostname==='dl.ndl.go.jp') {
    const [,,id,,frame]=u.pathname.split('/');
    return Number(frame)<=ndlBooks.get(id)?.count?ndlIndex(id):'';
  }
  if(u.hostname==='kokkai.ndl.go.jp') {
    const [,session,speech]=u.pathname.match(/^\/txt\/([A-Z0-9]+)\/(\d+)\/?$/i);
    return 'https://kokkai.ndl.go.jp/api/speech?speechID='+session+'_'+speech.padStart(3,'0')+'&recordPacking=json';
  }
  // Repository downloads lead to temporary storage URLs. Check the stable
  // record, not a signed redirect. The listing can change independently of the PDF.
  if(u.hostname==='archive.org') u.pathname='/metadata/'+u.pathname.split('/')[2];
  if(u.hostname==='hal.science') return halRoot+u.pathname.slice(1)+halFields;
  if(u.hostname==='hdl.handle.net') return nvaRoot+encodeURIComponent(u.pathname.slice(1));
  if(u.hostname==='huggingface.co') u.pathname=u.pathname.replace('/blob/','/raw/');
  if(u.hostname==='dspace.mit.edu') u.pathname=u.pathname.replace(/\/content$/,'');
  if(u.hostname==='dspace.mit.edu'&&u.pathname==='/server/api/core/bitstreams/'+mitFile) return mitBundle;
  if(u.hostname==='authors.library.caltech.edu'&&u.pathname.includes('/files/')) u.pathname='/api'+u.pathname;
  if(u.hostname==='ndownloader.figshare.com') {
    const id=u.pathname.split('/').at(-1);
    const item=figshareItems.get(id)?.[0];
    return item?figshareRoot+item+'/files/'+id:'';
  }
  if(u.hostname==='ntrs.nasa.gov') u.pathname=u.pathname.replace(/^\/api\/citations\/(\d+)\/downloads\/\1\.pdf$/,'/citations/$1');
  if(u.hostname==='nipr.repo.nii.ac.jp') u.pathname=u.pathname.replace(/^\/record\/(\d+)\/files\/KJ\d+\.pdf$/,'/records/$1');
  // Check the arXiv version history page once, even if both PDF and HTML are cited.
  if(u.hostname==='arxiv.org') u.pathname=u.pathname.replace(/^\/(pdf|html)\//,'/abs/').replace(/\.pdf$/,'');
  u.hash='';
  return u.href;
}

const MB=1024*1024;
// Only these scans need more space. Retain the PDF header for type checks,
// hash the rest in the stream and keep limits on other response types intact.
const largeScans=new Map([
  ['https://www.e-rara.ch/zut/download/pdf/23964717',64],
  ['https://damfailures.org/sites/default/files/wp-pdf/IR_St.-Francis.pdf',64],
  ['https://www.govinfo.gov/content/pkg/FR-1974-04-05/pdf/FR-1974-04-05.pdf',112],
  ['https://www.govinfo.gov/content/pkg/FR-1974-10-04/pdf/FR-1974-10-04.pdf',80],
  ['https://www.govinfo.gov/content/pkg/FR-1977-09-09/pdf/FR-1977-09-09.pdf',64],
  ['https://www.govinfo.gov/content/pkg/FR-1978-03-17/pdf/FR-1978-03-17.pdf',112]
]);
// A secondary signal for triage, never a substitute for comparing the bytes.
// Do not render, execute, or fetch anything referenced by the document.
function htmlFingerprint(bytes,contentType,cells) {
  const encoding=/charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1]??'utf-8';
  let html;
  try { html=new TextDecoder(encoding,{fatal:true}).decode(bytes); }
  catch { return {}; }
  const hash=createHash('sha256');
  const tag=/<\/?([a-z][\w:-]*)\b|<![^-]|<\?/iy;
  let pos=0,hasText=false;
  const add=s=>{
    const text=s.replace(/\s+/g,' ').trim();
    if(text) { hash.update(text).update('\n'); hasText=true; }
  };
  while(pos<html.length) {
    const start=html.indexOf('<',pos);
    if(start===-1) { add(html.slice(pos)); break; }
    add(html.slice(pos,start));
    if(html.startsWith('<!--',start)) {
      const end=html.indexOf('-->',start+4);
      if(end===-1) return {};
      pos=end+3;
      continue;
    }
    tag.lastIndex=start;
    const match=tag.exec(html);
    if(!match) { add('<'); pos=start+1; continue; }
    let quote='';
    pos=tag.lastIndex;
    for(;pos<html.length;pos++) {
      const ch=html[pos];
      if(quote) { if(ch===quote) quote=''; }
      else if(ch==='"'||ch==="'") quote=ch;
      else if(ch==='>') break;
    }
    if(pos===html.length) return {};
    pos++;
    const name=match[1]?.toLowerCase();
    // In the trial sheet an empty cell means a miss. The characters in the
    // document can stay identical when the sequence of correct trials changes.
    if(cells&&['td','tr','th'].includes(name)&&html[start+1]!=='/') hash.update('\0'+name+'\n');
    if(html[start+1]!=='/'&&(name==='script'||name==='style')) {
      const close=name==='script'?/<\/script\s*>/ig:/<\/style\s*>/ig;
      close.lastIndex=pos;
      if(!close.test(html)) return {};
      pos=close.lastIndex;
    }
  }
  return hasText?{textMethod:cells?'html-cells-v1':'html-v1',textSha256:hash.digest('hex')}:{};
}
// Keep only digests in the report. The raw response is still compared in full,
// including API-generated metadata that can change independently of a trial.
const trialSections=['protocolSection','resultsSection','documentSection'];
function trialFingerprint(bytes,id) {
  const record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(record?.protocolSection?.identificationModule?.nctId!==id) return null;
  const digests={};
  for(const key of trialSections) {
    const data=record[key]??null;
    if(Array.isArray(data)||(data!==null&&typeof data!=='object')) return null;
    // Include the results flag, even if no detailed outcome tables are posted.
    const content=key==='resultsSection'?[record.hasResults,data]:data;
    digests[key]=createHash('sha256').update(JSON.stringify(content)).digest('hex');
  }
  return {id,method:'ctgov-v2-sections-v1',digests};
}
function compareTrial(trial,old) {
  if(old?.method!==trial.method||old.id!==trial.id||
    !trialSections.every(key=>/^[a-f0-9]{64}$/.test(old.digests?.[key]))) return null;
  return trialSections.filter(key=>trial.digests[key]!==old.digests[key]);
}
const archiveRoot='https://archive.org/metadata/';
const nvaRoot='https://api.nva.unit.no/search/resources?query=';
const halRoot='https://api.archives-ouvertes.fr/search/?q=halId_s:';
const halFields='&fl=halId_s,version_i,doiId_s,title_s,authFullName_s,producedDateY_i,abstract_s,openAccess_bool,files_s&wt=json';
// One unversioned HAL record. The deposit can be revised independently of the
// publisher. Ignore search timing and ranking; never follow a file from the API.
function halListing(bytes,url) {
  let result;
  try { result=JSON.parse(bytes)?.response; } catch { return ''; }
  if(result?.numFound!==1||!Array.isArray(result.docs)||result.docs.length!==1) return '';
  const hit=result.docs[0],list=xs=>Array.isArray(xs)&&xs.every(x=>typeof x==='string'&&x.trim());
  if(hit?.halId_s!==url.slice(halRoot.length,-halFields.length)||!Number.isInteger(hit.version_i)||hit.version_i<1||
     ![hit.title_s,hit.authFullName_s,hit.abstract_s].every(xs=>list(xs)&&xs.length)||
     (hit.files_s!=null&&!list(hit.files_s))) return '';
  const signature=[hit.halId_s,hit.version_i,hit.doiId_s,hit.title_s,hit.authFullName_s,
    hit.producedDateY_i,hit.abstract_s,hit.openAccess_bool,[...(hit.files_s??[])].sort()];
  return createHash('sha256').update(JSON.stringify(signature)).digest('hex');
}
const spreadsheetType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// This inventory includes digitised volumes whose titles contain spaces.
// These are catalogue fields only. They never supply a request URL.
const pdfName=name=>typeof name==='string'&&/^[\w.-][\w .-]{0,249}\.pdf$/.test(name);
function archiveListing(bytes,id,required) {
  let value;
  try {value=JSON.parse(bytes.toString('utf8'));} catch {return null;}
  const meta=value?.metadata;
  if(meta?.identifier!==id||!Array.isArray(value.files)||value.is_dark) return null;
  // Compare bibliographic data and the PDF inventory. Download counts,
  // mirrors and temporary storage paths can change between requests.
  const files=value.files.filter(f=>pdfName(f?.name)&&String(f.private)!=='true')
    .map(f=>[f.name,f.size,f.sha1]).sort(([a],[b])=>a.localeCompare(b));
  const indexedPDFs=files.map(([name])=>name);
  if(!indexedPDFs.length||required.some(name=>!indexedPDFs.includes(name))) return null;
  // A public catalogue may list individual files even when access varies.
  // Never turn that listing into a successful or reusable download check.
  if(String(meta['access-restricted-item'])==='true') return {manual:true};
  const data=JSON.stringify([id,meta.title,meta.creator,meta.date,meta.publisher,files]);
  return {indexedPDFs,sha256:createHash('sha256').update(data).digest('hex')};
}
function opinionMatches(bytes,url) {
  const [,volume,filename]=url.match(/\/f2d\/(\d+)\/cases\/(\d+-\d+)\.json$/);
  const citation=volume+' F.2d '+Number(filename.split('-')[0]);
  try {
    const record=JSON.parse(bytes.toString('utf8'));
    return record.file_name===filename&&record.citations.some(c=>c.cite===citation)&&
      record.casebody.opinions.some(o=>typeof o.text==='string'&&o.text.trim());
  } catch {return false;}
}
// MIT redirects downloads to short-lived signed links. Track the repository
// record without loading links from it or treating it as a copy of the PDF.
function mitListing(bytes,id) {
  let file;
  try {file=JSON.parse(bytes.toString('utf8'));} catch {return null;}
  if(id==='bitstreams'){
    const entries=file?._embedded?.bitstreams;
    if(file?._links?.self?.href!==mitBundle||!Array.isArray(entries)) return null;
    const matches=entries.filter(item=>item?.id===mitFile);
    if(matches.length!==1) return null;
    id=mitFile;
    file=matches[0];
  }
  if(file?.id!==id||file.type!=='bitstream'||file.bundleName!=='ORIGINAL'||
    typeof file.name!=='string'||!/^.+\.pdf$/i.test(file.name)||
    !Number.isSafeInteger(file.sizeBytes)||file.sizeBytes<1) return null;
  const {checkSumAlgorithm:algorithm,value}=file.checkSum??{};
  if(typeof algorithm!=='string'||!algorithm||typeof value!=='string'||!/^[a-f0-9]{32,128}$/i.test(value)) return null;
  const data=JSON.stringify([id,file.name,file.sizeBytes,algorithm,value]);
  return createHash('sha256').update(data).digest('hex');
}
function caltechListing(bytes,url) {
  let file;
  try {file=JSON.parse(bytes.toString('utf8'));} catch {return null;}
  if(file?.links?.self!==url||file.key!==url.split('/').at(-1)||file.access?.hidden!==false||
    file.status!=='completed'||file.mimetype!=='application/pdf'||!Number.isSafeInteger(file.size)||file.size<1||
    typeof file.checksum!=='string'||!/^md5:[a-f0-9]{32}$/.test(file.checksum)) return null;
  return createHash('sha256').update(JSON.stringify([url,file.size,file.checksum])).digest('hex');
}
function figshareListing(bytes,id) {
  let file;
  try {file=JSON.parse(bytes.toString('utf8'));} catch {return null;}
  const [,format='pdf']=figshareItems.get(id)??[];
  const type={pdf:'application/pdf',xls:'application/vnd.ms-excel',xlsx:spreadsheetType}[format];
  if(!Number.isSafeInteger(file?.id)||String(file.id)!==id||file.is_link_only!==false||
    !type||file.mimetype!==type||typeof file.name!=='string'||file.name.length<=format.length+1||
    !file.name.toLowerCase().endsWith('.'+format)||
    !Number.isSafeInteger(file.size)||file.size<1||
    typeof file.computed_md5!=='string'||!/^[a-f0-9]{32}$/i.test(file.computed_md5)) return null;
  // Never request download_url. Only compare these public listing fields.
  const data=JSON.stringify([id,file.name,file.size,file.computed_md5.toLowerCase()]);
  return createHash('sha256').update(data).digest('hex');
}
// Compare the abstract and citation, skipping the directory's maintenance fields.
// Norway's NVA issues expiring file links. Match the public Handle, then
// compare the bibliographic record and public PDF entries, never signed URLs.
function nvaListing(bytes,url) {
  let result;
  try { result=JSON.parse(bytes); } catch { return ''; }
  const hit=result?.hits?.[0];
  const handle='https://hdl.handle.net/'+new URL(url).searchParams.get('query');
  if(result?.totalHits!==1||!Array.isArray(result.hits)||result.hits.length!==1||
     hit?.status!=='PUBLISHED'||!hit.identifier||!Array.isArray(hit.additionalIdentifiers)||
     !hit.additionalIdentifiers.some(v=>v?.type==='HandleIdentifier'&&v.value===handle)) return '';
  const item=hit.entityDescription;
  if(typeof item?.mainTitle!=='string'||!item.mainTitle.trim()||!Array.isArray(item.contributors)||
     !Array.isArray(hit.associatedArtifacts)) return '';
  const authors=item.contributors.filter(c=>c?.role?.type==='Creator').map(c=>c.identity?.name);
  const files=hit.associatedArtifacts.filter(f=>f?.type==='OpenFile'&&f.mimeType==='application/pdf')
    .map(f=>[f.identifier,f.name,String(f.size)]).sort(([a],[b])=>String(a).localeCompare(String(b)));
  if(!authors.length||authors.some(a=>typeof a!=='string'||!a.trim())||!files.length||
     files.some(([id,name,size])=>!id||!name||!/^[1-9]\d*$/.test(size))) return '';
  const value=[hit.identifier,item.mainTitle,authors,item.publicationDate?.year,item.abstract,files];
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
function doajFingerprint(bytes,id) {
  let record;
  try { record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); } catch { return null; }
  const bib=record?.bibjson;
  const text=value=>typeof value==='string'&&value.trim().length>0;
  if(record?.id!==id||!text(bib?.title)||!text(bib.abstract)||!Array.isArray(bib.identifier)) return null;
  const doi=bib.identifier.filter(x=>x?.type==='doi'&&text(x.id)).map(x=>x.id.toLowerCase()).sort();
  if(!doi.length) return null;
  const authors=Array.isArray(bib.author)?bib.author.map(a=>a?.name):[];
  const content=JSON.stringify([id,doi,bib.title,authors,bib.journal?.title,bib.year,bib.abstract]);
  return createHash('sha256').update(content).digest('hex');
}
async function inspect(url,request,required) {
  // Older scanned reports can take longer to transfer. Keep the byte cap.
  const law=url.startsWith('https://laws.e-gov.go.jp/api/1/lawdata/');
  const pdf=/\.pdf(?:$|\?)/i.test(url)||(url.startsWith('https://www.jstage.jst.go.jp/')&&url.includes('/_pdf'))||
    (url.startsWith('https://journals.plos.org/')&&url.includes('/article/file?'))||
    url.startsWith('https://europepmc.org/api/getPdf?pmcid=')||
    url.startsWith('https://www.justice.gov/archives/opa/press-release/file/')||
    url.startsWith('https://journal.iwc.int/index.php/jcrm/article/download/')||
    url.startsWith('https://iopscience.iop.org/article/')||url.startsWith('https://www.cambridge.org/core/services/')||
    ['https://www.e-rara.ch/zut/download/pdf/','https://iiif.wellcomecollection.org/pdf/','https://articles.adsabs.harvard.edu/pdf/',
    'https://www.fsc.go.jp/fsciis/','https://publikationen.bibliothek.kit.edu/',
    'https://smw.ch/index.php/smw/article/download/','https://njl-admin.nihr.ac.uk/document/download/',
    'https://spiral.imperial.ac.uk/server/api/core/bitstreams/','https://pure.mpg.de/rest/items/',
    'https://edepot.wur.nl/','https://open.uct.ac.za/server/api/core/bitstreams/',
    'https://he02.tci-thaijo.org/index.php/sirirajmedj/article/download/',
    'https://ojs.bibl.u-szeged.hu/index.php/suc/article/download/',
    'https://jyx.jyu.fi/bitstreams/','https://www.aeaweb.org/conference/2010/retrieve.php?',
    ...Array.from(universityPapers.keys(),host=>`https://${host}/cgi/viewcontent.cgi?`),
    'https://www.sahumanities.org/index.php/sah/article/download/'].some(prefix=>url.startsWith(prefix));
  const xls=url.startsWith('https://www.mhlw.go.jp/')&&url.endsWith('.xls');
  const supplement=url.startsWith('https://static-content.springer.com/')&&url.endsWith('.xlsx');
  const sheet=xls||supplement||(url.startsWith('https://files.ontario.ca/')&&url.endsWith('.xlsx'));
  // Hash the supplementary download as supplied. Never unpack data or run code.
  const pmcObject=url.startsWith('https://pmc-oa-opendata.s3.amazonaws.com/');
  const zip=pmcObject&&url.endsWith('.zip');
  const docx=pmcObject&&/\.docx$/i.test(url);
  const archive=url.startsWith(archiveRoot);
  const book=ndlIndexes.get(url);
  const iiif=url===deeManifest||!!book;
  const mit=url===mitBundle||url.startsWith('https://dspace.mit.edu/server/api/core/bitstreams/');
  const caltech=url.startsWith('https://authors.library.caltech.edu/api/records/');
  const figshare=url.startsWith(figshareRoot);
  const doaj=url.startsWith('https://doaj.org/api/articles/');
  const nva=url.startsWith(nvaRoot);
  const hal=url.startsWith(halRoot);
  const sky=skyByURL.get(url);
  const readme=url.startsWith('https://huggingface.co/');
  const opinion=url.startsWith('https://static.case.law/');
  const timeout=url.startsWith('https://nvlpubs.nist.gov/')||largeScans.has(url)?300000:(pdf||sheet||zip)?90000:25000;
  const r=await request(url,{redirect:'manual',signal:AbortSignal.timeout(timeout),
    headers:{'user-agent':'ScienceMisbeliefArchive/1.0 (https://github.com/nanikasheila/science-misbelief-archive-public)'}});
  const status=r.status;
  if(!r.ok||!r.body||status===206||r.headers.has('content-range')) {
    await r.body?.cancel();
    return {status,state:status>=300&&status<400?'redirect':'unverified'};
  }
  const mime=(r.headers.get('content-type')??'').split(';')[0].toLowerCase().trim();
  const ndl=url.startsWith('https://kokkai.ndl.go.jp/api/speech?');
  const trialId=url.startsWith('https://clinicaltrials.gov/api/v2/studies/')?url.split('/').at(-1):null;
  const documentTypes=['application/pdf','text/html','application/xhtml+xml','text/plain'];
  const valid=mit?['application/hal+json','application/json'].includes(mime):
    trialId||archive||opinion||caltech||figshare||doaj||nva||hal||sky||iiif?mime==='application/json':readme?mime==='text/plain':
    xls?mime==='application/vnd.ms-excel':sheet?mime===spreadsheetType||(supplement&&mime==='application/octet-stream'):
    zip||docx?['application/zip','application/octet-stream','binary/octet-stream'].includes(mime)||
      (docx&&mime==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'):
    law?['application/xml','text/xml'].includes(mime):documentTypes.includes(mime)||
      (pdf&&pmcObject&&['application/octet-stream','binary/octet-stream'].includes(mime));
  if(!ndl&&!valid) {
    await r.body.cancel();
    return {status,state:'unexpected-type',mime};
  }
  let length=0;
  const html=mime==='text/html'||mime==='application/xhtml+xml';
  const limit=(supplement?1:mime==='application/pdf'?(largeScans.get(url)??32):sheet?32:12)*MB;
  const hash=createHash('sha256');
  const sample=[];
  for await(const chunk of r.body) {
    if(ndl||trialId||html||archive||opinion||mit||caltech||figshare||doaj||nva||hal||sky||docx||iiif||supplement) sample.push(chunk);
    else if(length<16000) sample.push(chunk.subarray(0,16000-length));
    length+=chunk.byteLength;
    if(length>limit) return {status,state:'oversize',mime};
    hash.update(chunk);
  }
  const bytes=Buffer.concat(sample);
  if(supplement&&(!bytes.includes('[Content_Types].xml')||!bytes.includes('xl/workbook.xml')||
     !bytes.includes('xl/worksheets/sheet1.xml')||!bytes.includes('PK\x05\x06')))
    return {status,state:'unexpected-content',mime};
  if(iiif&&!(book?hasBookFrames(bytes,url,book):hasDeeLeaves(bytes))) return {status,state:'unexpected-content',mime};
  // A supplementary DOCX needs Word package parts, not just a generic ZIP
  // signature. Look only for names in the archive, without extracting them.
  if(docx&&(!bytes.includes('[Content_Types].xml')||!bytes.includes('word/document.xml')||
      !bytes.includes('PK\x05\x06'))) return {status,state:'unexpected-content',mime};
  if(url===cruiseRecord&&(!html||!bytes.includes('href="'+cruiseReport+'"')||
    !/Pb\.csv[\s\S]{0,500}MD5:[a-f0-9]{32}/i.test(bytes.toString('utf8'))))
    return {status,state:'unexpected-content',mime};
  if(sky) {
    try {
      const table=extractTable(sky,JSON.parse(bytes.toString('utf8')));
      return {status,state:'retrieved',mime,bytes:Buffer.byteLength(table),sha256:createHash('sha256').update(table).digest('hex')};
    } catch {
      return {status,state:'unexpected-content',mime};
    }
  }
  // Neither a search page nor a registration number echoed by a form
  // establishes that the requested entry was returned.
  const registry=registryField(url);
  if(registry&&(!html||registry.field.exec(bytes.toString('utf8'))?.[1]!==registry.expected))
    return {status,state:'unexpected-content',mime};
  if(nva||caltech||hal) {
    const sha256=hal?halListing(bytes,url):caltech?caltechListing(bytes,url):nvaListing(bytes,url);
    if(!sha256) return {status,state:'unexpected-content',mime};
    return {status,state:'retrieved',mime,bytes:length,sha256};
  }
  if(mit||figshare||doaj) {
    const fingerprint=doaj?doajFingerprint:mit?mitListing:figshareListing;
    const sha256=fingerprint(bytes,url.split('/').at(-1));
    if(!sha256) return {status,state:'unexpected-content',mime};
    return {status,state:'retrieved',mime,bytes:length,sha256};
  }
  if(opinion&&!opinionMatches(bytes,url)) return {status,state:'unexpected-content',mime};
  if(archive) {
    const listing=archiveListing(bytes,url.slice(archiveRoot.length),required);
    if(!listing) return {status,state:'unexpected-content',mime};
    if(listing.manual) return {status,state:'restricted-item',mime};
    return {status,state:'retrieved',mime,bytes:length,...listing};
  }
  if(trialId) {
    let trial;
    try { trial=trialFingerprint(bytes,trialId); } catch { trial=null; }
    if(!trial) return {status,state:'unexpected-content',mime};
    return {status,state:'retrieved',mime,bytes:length,sha256:hash.digest('hex'),trial};
  }
  const header=bytes.subarray(0,ndl?bytes.length:16000).toString('utf8');
  if(url.endsWith('/firas_monopole_spec_v1.txt')){
    const points=header.split('\n').filter(line=>!/^\s*(?:#|$)/.test(line));
    if(mime!=='text/plain'||length>16000||!header.startsWith('# COBE/FIRAS CMB monopole spectrum')||
       !header.includes('2.725 K')||points.length!==43||!points.every(line=>
         /^\s*\d+\.\d{2}\s+\d+\.\d{3}\s+-?\d+\s+[1-9]\d*\s+-?\d+\s*$/.test(line)))
      return {status,state:'unexpected-content',mime};
  }
  if(readme&&(!header.startsWith('---')||!header.includes('roberta-academic-detector')))
    return {status,state:'unexpected-content',mime};
  // The legal text API also returns XML and HTTP 200 for some lookup errors.
  if(law&&(!header.includes('<Code>0</Code>')||!header.includes('<LawFullText>')||
      !header.includes('<LawId>'+url.split('/').pop()+'</LawId>'))) {
    return {status,state:'unexpected-content',mime};
  }
  if (ndl) {
    const record=JSON.parse(header)?.speechRecord?.[0];
    if (!record?.speech || record.speechID!==new URL(url).searchParams.get('speechID')) return {status,state:'unexpected-content',mime};
    const content=JSON.stringify([record.date,record.speaker,record.speech]);
    return {status,state:'retrieved',mime,bytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex')};
  }
  // The 2006 MHLW table uses a compound binary file, not an OOXML ZIP.
  // Compare its signature as raw bytes. No workbook content is evaluated.
  const badSheet=xls?!bytes.subarray(0,8).equals(Buffer.from('d0cf11e0a1b11ae1','hex')):
    (sheet||zip||docx)&&!header.startsWith('PK\u0003\u0004');
  if (!length||badSheet||((mime==='application/pdf'||pdf)&&!header.startsWith('%PDF-'))||
      /<title>[^<]*(?:access denied|forbidden|not found|(?<!\d)404(?!\d)|just a moment|captcha|crowdsec challenge|ページが見つかりません)/i.test(header)) {
    return {status,state:'unexpected-content',mime};
  }
  const text=html?htmlFingerprint(bytes,r.headers.get('content-type'),url==='https://quackwatch.org/related/ttdata/'):{};
  return {status,state:'retrieved',mime,bytes:length,sha256:hash.digest('hex'),...text};
}

// Reuse only measurement fields. Current archive entries determine all URLs,
// case names and citation numbers, including when a reference has moved.
function observation(row,reportDate) {
  // Legacy baselines contained only the URL and the file digest.
  if((row?.state!==undefined&&row.state!=='retrieved')||typeof row?.sha256!=='string'||!/^[0-9a-f]{64}$/.test(row.sha256)) return null;
  const data={state:'retrieved',sha256:row.sha256};
  const date=Object.hasOwn(row,'checkedAt')?row.checkedAt:reportDate;
  data.checkedAt=typeof date==='string'&&Number.isFinite(Date.parse(date))?new Date(date).toISOString():null;
  if(Number.isInteger(row.status)) data.status=row.status;
  if(Number.isSafeInteger(row.bytes)) data.bytes=row.bytes;
  if(typeof row.mime==='string') data.mime=row.mime;
  if(Array.isArray(row.indexedPDFs)&&row.indexedPDFs.length&&row.indexedPDFs.every(pdfName))
    data.indexedPDFs=row.indexedPDFs;
  if(['html-v1','html-cells-v1'].includes(row.textMethod)&&typeof row.textSha256==='string'&&/^[0-9a-f]{64}$/.test(row.textSha256)) {
    data.textMethod=row.textMethod;
    data.textSha256=row.textSha256;
  }
  const trial=row.trial;
  if(trial?.method==='ctgov-v2-sections-v1'&&typeof trial.id==='string'&&/^NCT\d{8}$/.test(trial.id)&&
    trialSections.every(k=>typeof trial.digests?.[k]==='string'&&/^[0-9a-f]{64}$/.test(trial.digests[k]))) {
    data.trial={id:trial.id,method:trial.method,digests:Object.fromEntries(trialSections.map(k=>[k,trial.digests[k]]))};
    data.trialChanges=Array.isArray(row.trialChanges)?trialSections.filter(k=>row.trialChanges.includes(k)):null;
  }
  for(const k of ['changed','textChanged']) data[k]=typeof row[k]==='boolean'?row[k]:null;
  return data;
}
export async function monitorReports(cases,{request=fetch,pause=delay,previous=null,resume=false}={}) {
  const targets=new Map(),hostTimes=new Map(),blocked=new Set(),pdfs=new Map();
  let all=0,covered=0;
  for(const c of cases) for(const r of c.references) {
    all++;
    const urls=new Set();
    for(const link of r.urls) {
      const url=reportURL(link);
      if(!url) continue;
      urls.add(url);
      if(url.startsWith(archiveRoot)) {
        // A multi-volume viewer URL selects one PDF. A different volume
        // in the same catalogue record cannot take its place.
        const [,action,,file]=new URL(link).pathname.split('/');
        const name=action==='download'?file:file?.startsWith('micro_IA')?decodeURIComponent(file)+'.pdf':null;
        if(name) {
          if(!pdfs.has(url)) pdfs.set(url,new Set());
          pdfs.get(url).add(name);
        }
      }
    }
    if(urls.size) covered++;
    for(const url of urls) {
      if(!targets.has(url)) targets.set(url,[]);
      targets.get(url).push({slug:c.slug,number:r.number});
    }
  }
  const before=new Map((previous?.pages??[]).map(p=>[p.url,p]));
  const pages=[];
  for(const [url,references] of targets) {
    const prior=before.get(url);
    const saved=observation(prior,previous?.checkedAt);
    const required=[...(pdfs.get(url)??[])];
    const coveredScan=!url.startsWith(archiveRoot)||
      (saved?.indexedPDFs&&required.every(file=>saved.indexedPDFs.includes(file)));
    if(resume&&saved&&prior.state==='retrieved'&&coveredScan) {
      pages.push({url,references,...saved,reused:true});
      continue;
    }
    const host=new URL(url).hostname;
    let check;
    if(blocked.has(host)) check={state:'deferred'};
    else {
      const spacing=host==='europepmc.org'?6500:['arxiv.org','kokkai.ndl.go.jp'].includes(host)?3100:1100;
      const wait=spacing-(Date.now()-(hostTimes.get(host)??0));
      if(wait>0) await pause(wait);
      try {
        check=await inspect(url,request,required);
        if([429,503].includes(check.status)) blocked.add(host);
      } catch(e) { check={state:'unverified',message:e.name}; }
      hostTimes.set(host,Date.now());
      check.checkedAt=new Date().toISOString();
    }
    const old=saved??observation(prior?.lastRetrieved);
    if(!check.sha256&&old) check.lastRetrieved=old;
    const changed=check.sha256&&old?check.sha256!==old.sha256:null;
    if(check.trial) check.trialChanges=compareTrial(check.trial,old?.trial);
    const textChanged=check.textSha256&&old?.textSha256&&check.textMethod===old.textMethod
      ?check.textSha256!==old.textSha256:null;
    pages.push({url,references,...check,changed,textChanged});
  }
  const ok=pages.filter(p=>p.state==='retrieved').length;
  const reused=pages.filter(p=>p.reused).length;
  const deferred=pages.filter(p=>p.state==='deferred').length;
  return {guidance:'HALは公開書誌・版番号・要旨・ファイル一覧、arXivは要旨ページ、NASA技術報告書と国立極地研究所は書誌ページ、Internet Archiveは書誌とPDF一覧、国立国会図書館の登録図書とケンブリッジの写本はIIIF目録の画像識別子、国会会議録は会議録APIで日付・発言者・発言本文を照合します。ClinicalTrials.govは登録番号を照合し、trialChanges に試験計画・結果・文書情報の差を示します。reused は以前の取得結果です。changed は書式の変更も含みます。textChanged はHTMLから抽出できた文字列の比較で、リンク先や図の変更を見逃します。null は比較不能です。資料の同一性や主張の根拠は別途確認してください。',
    counts:{totalReferences:all,eligibleReferences:covered,targets:pages.length,retrieved:ok,
      reused,deferred,requested:pages.length-reused-deferred,
      unverified:pages.length-ok,changed:pages.filter(p=>p.changed).length,
      textChanged:pages.filter(p=>p.textChanged).length,textCompared:pages.filter(p=>p.textChanged!==null).length},pages};
}
