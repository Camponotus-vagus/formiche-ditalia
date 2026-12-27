// Terms of the anatomy page, by body region: the single list used by the term
// panel (AnatomyExplorer) and by the 3D viewer (AnatomyViewer3D). The part each
// term lights up on the models is defined in src/lib/formiche-3d/ (`terms`).

export interface AnatomyTerm { id: string; label_it: string; label_en: string }
export interface AnatomyRegion { id: string; label_it: string; label_en: string; terms: AnatomyTerm[] }

const t = (id: string, label_it: string, label_en: string): AnatomyTerm => ({ id, label_it, label_en });

export const ANATOMY_REGIONS: AnatomyRegion[] = [
  { id: 'head', label_it: 'Capo', label_en: 'Head', terms: [
    t('antenna', 'Antenna', 'Antenna'),
    t('antennal-club', 'Clava antennale', 'Antennal club'),
    t('antennal-socket', 'Torulo antennale', 'Antennal socket'),
    t('clypeus', 'Clipeo', 'Clypeus'),
    t('clypeal-margin', 'Margine anteriore del clipeo', 'Anterior clypeal margin'),
    t('clypeal-ridge', 'Cresta laterale del clipeo', 'Lateral clypeal ridge'),
    t('clypeal-socket', 'Fossetta clipeale', 'Clypeal socket'),
    t('compound-eye', 'Occhio composto', 'Compound eye'),
    t('frontal-carina', 'Carena frontale', 'Frontal carina'),
    t('frontal-lobe', 'Lobo frontale', 'Frontal lobe'),
    t('frontal-triangle', 'Triangolo frontale', 'Frontal triangle'),
    t('funiculus', 'Funicolo', 'Funiculus'),
    t('mandible', 'Mandibola', 'Mandible'),
    t('masticatory-margin', 'Margine masticatorio', 'Masticatory margin'),
    t('buccal-cavity', 'Cavità boccale', 'Buccal cavity'),
    t('labrum', 'Labbro superiore (labrum)', 'Labrum'),
    t('maxilla', 'Mascella (maxilla)', 'Maxilla'),
    t('labium', 'Labbro inferiore (labium)', 'Labium'),
    t('labial-palp', 'Palpo labiale', 'Labial palp'),
    t('maxillary-palp', 'Palpo mascellare', 'Maxillary palp'),
    t('ocelli', 'Ocelli', 'Ocelli'),
    t('scape', 'Scapo', 'Scape'),
    t('scrobe', 'Scrobo antennale', 'Scrobe'),
    t('gena', 'Guancia (gena)', 'Gena'),
    t('occipital-margin', 'Margine posteriore del capo', 'Posterior margin of the head'),
  ] },
  { id: 'mesosoma', label_it: 'Mesosoma (torace)', label_en: 'Mesosoma (thorax)', terms: [
    t('mesosoma', 'Mesosoma', 'Mesosoma'),
    t('pronotum', 'Pronoto', 'Pronotum'),
    t('mesonotum', 'Mesonoto', 'Mesonotum'),
    t('metanotum', 'Metanoto', 'Metanotum'),
    t('metanotal-impression', 'Impressione metanotale', 'Metanotal impression'),
    t('mesopleuron', 'Mesopleura', 'Mesopleuron'),
    t('metapleuron', 'Metapleura', 'Metapleuron'),
    t('propodeum', 'Propodeo', 'Propodeum'),
    t('propodeal-spiracle', 'Stigma (spiracolo) propodeale', 'Propodeal spiracle'),
    t('propodeal-spine', 'Spina propodeale', 'Propodeal spine'),
    t('propodeal-lobe', 'Lobo propodeale', 'Propodeal lobe'),
    t('metapleural-gland', 'Orifizio ghiandola metapleurale', 'Orifice of metapleural gland'),
  ] },
  { id: 'legs', label_it: 'Zampe', label_en: 'Legs', terms: [
    t('coxa', 'Coxa', 'Coxa'),
    t('trochanter', 'Trocantere', 'Trochanter'),
    t('femur', 'Femore', 'Femur'),
    t('tibia', 'Tibia', 'Tibia'),
    t('apical-spur', 'Sperone apicale della tibia', 'Apical spur of tibia'),
    t('tarsus', 'Tarso', 'Tarsus'),
    t('claws', 'Unghie', 'Claws'),
  ] },
  { id: 'waist', label_it: 'Vita (peziolo)', label_en: 'Waist (petiole)', terms: [
    t('petiole', 'Peziolo', 'Petiole'),
    t('peduncle', 'Peduncolo del peziolo', 'Petiolar peduncle'),
    t('petiolar-node', 'Nodo o squama del peziolo', 'Petiolar node or scale'),
    t('postpetiole', 'Postpeziolo', 'Postpetiole'),
  ] },
  { id: 'gaster', label_it: 'Gastro', label_en: 'Gaster', terms: [
    t('gaster', 'Gastro', 'Gaster'),
    t('first-tergite', 'Primo tergite del gastro', 'First gastral tergite'),
    t('first-sternite', 'Primo sternite del gastro', 'First gastral sternite'),
    t('cloacal-orifice', 'Orifizio cloacale (acidoporo)', 'Cloacal orifice (acidopore)'),
    t('sting', 'Pungiglione', 'Sting'),
  ] },
  { id: 'integument', label_it: 'Tegumento', label_en: 'Integument', terms: [
    t('setae', 'Setole erette', 'Erect setae'),
    t('pubescence', 'Pubescenza', 'Pubescence'),
  ] },
];

export const TERM_BY_ID: Record<string, AnatomyTerm> = Object.fromEntries(
  ANATOMY_REGIONS.flatMap(r => r.terms.map(x => [x.id, x]))
);
