/*
 * What a line of a rare adds to its price, apart from its tier: 3 a line that sets the price on its own, 2 one that
 * buyers search for, 1 one that helps, 0 one nobody pays for. A tier alone misled the search (27 Dec 2026): a T1
 * "35% reduced Attribute Requirements" was asked for, a T3 cast speed was not, so a 25 Divine staff was compared with
 * cheap ones that shared two lines with it.
 */
const KEY = /to Level of all .*Skills|\bto Spirit\b/i;
const NONE = /per enemy (killed|hit)|on Kill|Attribute Requirements|Light Radius|Thorns|Flammability|\bStun|Buildup|\bBuild-up|Chill|Freeze Duration|Shock Duration|Ailment|Duration on you|Regenerat|Leech|Accuracy|Curse Magnitude|in your Presence|Flask|Charm|Slowing|Ignite|Bleeding|Poison|Life Cost|Gold|Knockback|Pin\b|Blind|Hinder/i;
const CASTER = /more Spell Damage|increased (Spell|Elemental|Fire|Cold|Lightning|Chaos|Spell Physical) Damage|as Extra|Cast Speed|Critical Hit Chance for Spells|Critical Spell Damage|additional Projectile/i;
const ATTACK = /as Extra|Critical Damage Bonus|Critical Hit Chance|Attack Speed|additional (Arrow|Projectile)|increased Elemental Damage with Attacks|Projectile Speed/i;
const WORN = /Damage with (Bow|Spear|Melee|Projectile)|Rarity of Items|Cast Speed|Attack Speed|Critical|to Attacks$|as Extra|increased maximum (Energy Shield|Life|Mana)|increased (Spell|Elemental|Fire|Cold|Lightning|Chaos|Physical|Projectile|Melee) Damage|Movement Speed|Cooldown Recovery|Recoup|additional|to all Attributes/i;
const isCaster = (c) => /Wand|Staves|Staff|Sceptre|Foci|Focus/i.test(c) && !/Quarterst/i.test(c), isAttack = (c) => /Bow|Mace|Sword|Axe|Spear|Flail|Claw|Dagger|Quarterst|Talisman/i.test(c);
export function worthOf(line, itemClass = "") {
  const l = String(line ?? "");
  if (KEY.test(l)) return 3;
  // What is nothing elsewhere can be what the item is bought for: a sceptre's auras, a belt's charm slots, any line of a jewel.
  if (/Sceptre/i.test(itemClass) && /Allies in your Presence (deal|have)|Minions/i.test(l)) return 2;
  if (/Belt/i.test(itemClass) && /Charm Slot/i.test(l)) return 2;
  if (NONE.test(l)) return /Jewel/i.test(itemClass) ? 1 : 0;
  if (/^\+?\d+ to (maximum Mana|Armour|Evasion Rating|maximum Energy Shield)$/i.test(l)) return 0; // a hybrid's small half, or inside the defences
  if ((isCaster(itemClass) ? CASTER : isAttack(itemClass) ? ATTACK : WORN).test(l)) return 2;
  return 1;
}
