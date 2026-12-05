import { banhAnVat } from './banh-an-vat.mjs';
import { chayVaTrangMieng } from './chay-va-trang-mieng.mjs';
import { monMan } from './mon-man.mjs';
import { monNuoc } from './mon-nuoc.mjs';
import { monAu } from './mon-au.mjs';
import { monAnDo } from './mon-an-do.mjs';

export const dishes = [...monNuoc, ...monMan, ...banhAnVat, ...chayVaTrangMieng, ...monAu, ...monAnDo];

const slugs = new Set(dishes.map((dish) => dish.slug));
if (slugs.size !== dishes.length) {
  throw new Error('Duplicate dish slugs in seed data');
}
