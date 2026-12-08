import { fold } from './menu';

const photos = import.meta.glob('./assets/itens/*.webp', { eager: true, query: '?url', import: 'default' });

const dishPhotos = {
  'salmao': 'salmao',
  'minicontra': 'minicontra',
  'file de frango': 'frango',
  'calabresa toscana': 'calabresa',
  'omelete': 'omelete-prato',
  'dois hamburgueres com queijo': 'hamburgueres',
  'file mignon': 'mignon',
  'picanha a brasileira': 'picanha',
  'contra-file': 'contra-file',
  'file de frango a milanesa': 'milanesa',
  'file de frango a parmegiana': 'parmegiana',
  'strogonoff de carne': 'strogonoff',
};

const categoryPhotos = {
  'Pratos diários': 'almoco',
  'Pratos do dia': 'feijoada',
  'Massas e saladas': 'massas',
  'Grelhados e porções': 'grelhados',
  'Lanches e sanduíches': 'sanduiche',
  'Batata doce no prato': 'batata-doce',
  'Beirutes': 'beirute',
  'Tapiocas': 'tapioca',
  'Omeletes': 'omelete',
  'Matinais': 'matinais',
  'Sobremesas': 'sobremesa',
  'Sucos especiais': 'sucos-especiais',
  'Misturas de frutas': 'misturas',
  'Sucos regionais': 'sucos-regionais',
  'Vitaminas': 'vitamina',
  'Sucos funcionais': 'suco-verde',
  'Sucos naturais': 'misturas',
  'Frozen': 'frozen',
};

export function foodPhoto(item) {
  const dish = item.cat === 'Pratos diários' && dishPhotos[fold(item.title)];
  const file = dish || categoryPhotos[item.cat];
  return file ? photos[`./assets/itens/${file}.webp`] : undefined;
}
