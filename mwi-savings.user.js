// ==UserScript==
// @name         银河奶牛 · 攒钱计划
// @namespace    mwi.savings
// @version      1.0.0
// @author       im630
// @license      MIT
// @description  通过添加心愿装备/资源，自动评估购买心愿物品的攒钱进展。同时支持添加置换物品，能够更方便生活佬攒钱转战斗或者战斗佬攒钱更新装备。
// @homepage     https://github.com/im630/mwi-savings
// @match        https://www.milkywayidle.com/*
// @match        https://test.milkywayidle.com/*
// @match        https://www.milkywayidlecn.com/*
// @match        https://test.milkywayidlecn.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      cdn.jsdelivr.net
// @connect      cdn.jsdelivr.net.cn
// @connect      fastly.jsdelivr.net
// @connect      gcore.jsdelivr.net
// @noframes
// @downloadURL https://js.nainai.eu.org/proxy/update/https://update.greasyfork.org/scripts/602635/%E9%93%B6%E6%B2%B3%E5%A5%B6%E7%89%9B%20%C2%B7%20%E6%94%92%E9%92%B1%E8%AE%A1%E5%88%92.user.js
// @updateURL https://js.nainai.eu.org/proxy/update/https://update.greasyfork.org/scripts/602635/%E9%93%B6%E6%B2%B3%E5%A5%B6%E7%89%9B%20%C2%B7%20%E6%94%92%E9%92%B1%E8%AE%A1%E5%88%92.meta.js
// ==/UserScript==

(function () {
  'use strict';

  const pageWin = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
  function getPageLS() {
    try { return pageWin.localStorage; } catch (e) {
      try { return window.localStorage; } catch (e2) { return null; }
    }
  }

  function readStore(key, def) {
    try {
      if (typeof GM_getValue === 'function') {
        const v = GM_getValue(key, undefined);
        if (v !== undefined && v !== null) {
          if (typeof v === 'string') {
            try { return JSON.parse(v); } catch (e) { return v; }
          }
          return v;
        }
      }
    } catch (e) { /* fall through */ }
    try {
      const ls = getPageLS();
      if (!ls) return def;
      const raw = ls.getItem(key);
      return raw ? JSON.parse(raw) : def;
    } catch (e) { return def; }
  }

  function writeStore(key, value) {
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, value);
        return;
      }
    } catch (e) { /* fall through */ }
    try {
      const ls = getPageLS();
      if (ls) ls.setItem(key, JSON.stringify(value));
    } catch (e) { /* ignore */ }
  }

  function pageFetch(url, opts) {
    const f = pageWin.fetch ? pageWin.fetch.bind(pageWin) : (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) throw new Error('无 fetch');
    return f(url, opts);
  }

  function gmJson(url) {
    return new Promise(function (resolve, reject) {
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'GET',
          url: url,
          timeout: 15000,
          onload: function (res) {
            try {
              if (res.status >= 200 && res.status < 300) resolve(JSON.parse(res.responseText));
              else reject(new Error('HTTP ' + res.status));
            } catch (e) { reject(e); }
          },
          onerror: function () { reject(new Error('网络错误')); },
          ontimeout: function () { reject(new Error('超时')); }
        });
        return;
      }
      pageFetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(resolve, reject);
    });
  }

  /* ------------------------------------------------------------------
   * LZ-String 1.4.4 的 decompressFromUTF16 可读实现（MIT）
   * 仅保留解压 localStorage.initClientData 所需的部分
   * ------------------------------------------------------------------ */
  function decompressFromUTF16(compressed) {
    if (compressed == null) return '';
    if (compressed === '') return null;

    var dictionary = [];
    var enlargeIn = 4;
    var dictSize = 4;
    var numBits = 3;
    var entry = '';
    var result = [];
    var i;
    var w;
    var c;
    var data = { val: compressed.charCodeAt(0) - 32, position: 16384, index: 1 };

    function readBits(count) {
      var bits = 0;
      var maxpower = Math.pow(2, count);
      var power = 1;
      while (power !== maxpower) {
        var resb = data.val & data.position;
        data.position >>= 1;
        if (data.position === 0) {
          data.position = 16384;
          data.val = compressed.charCodeAt(data.index++) - 32;
        }
        bits |= (resb > 0 ? 1 : 0) * power;
        power <<= 1;
      }
      return bits;
    }

    for (i = 0; i < 3; i += 1) dictionary[i] = i;

    switch (readBits(2)) {
      case 0:
        c = String.fromCharCode(readBits(8));
        break;
      case 1:
        c = String.fromCharCode(readBits(16));
        break;
      case 2:
        return '';
    }

    dictionary[3] = c;
    w = c;
    result.push(c);

    while (true) {
      if (data.index > compressed.length) return '';

      switch (c = readBits(numBits)) {
        case 0:
          dictionary[dictSize++] = String.fromCharCode(readBits(8));
          c = dictSize - 1;
          enlargeIn--;
          break;
        case 1:
          dictionary[dictSize++] = String.fromCharCode(readBits(16));
          c = dictSize - 1;
          enlargeIn--;
          break;
        case 2:
          return result.join('');
      }

      if (enlargeIn === 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }

      if (dictionary[c]) {
        entry = dictionary[c];
      } else if (c === dictSize) {
        entry = w + w.charAt(0);
      } else {
        return null;
      }

      result.push(entry);
      dictionary[dictSize++] = w + entry.charAt(0);
      enlargeIn--;
      w = entry;

      if (enlargeIn === 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  const KEY = 'mwi.savings.v1';
  const MARKET_KEY = 'mwi.savings.market.v1';
  const CATALOG_KEY = 'mwi.savings.catalog.v3';
  const MARKET_URL = '/game_data/marketplace.json';
  const MARKET_TTL = 10 * 60 * 1000;
  const SWAP_TAX = 0.04;
  const NAMES_KEY = 'mwi.savings.names.v1';
  const NAMES_URLS = [
    'https://cdn.jsdelivr.net.cn/npm/@c3d.gg/mwi-types@1.5.1/dist/domains/items/items.json',
    'https://fastly.jsdelivr.net/npm/@c3d.gg/mwi-types@1.5.1/dist/domains/items/items.json',
    'https://gcore.jsdelivr.net/npm/@c3d.gg/mwi-types@1.5.1/dist/domains/items/items.json',
    'https://cdn.jsdelivr.net/npm/@c3d.gg/mwi-types@1.5.1/dist/domains/items/items.json'
  ];
  const NAMES_TTL = 30 * 24 * 60 * 60 * 1000;
  const INV_LOC = '/item_locations/inventory';
  const EQUIP_LOC = '/item_locations/equipment';
  const MARKET_LOC = '/item_locations/market';
  const LOCATIONS = ['库存', '技能', '装备', '房屋', 'Inventory', 'Skills', 'Equipment', 'House'];

  const LIFE_TYPE_META = {
    '/action_types/milking': { label: '挤奶', order: 1 },
    '/action_types/foraging': { label: '采摘', order: 2 },
    '/action_types/woodcutting': { label: '伐木', order: 3 },
    '/action_types/cheesesmithing': { label: '锻造', order: 4 },
    '/action_types/crafting': { label: '制作', order: 5 },
    '/action_types/tailoring': { label: '缝纫', order: 6 },
    '/action_types/cooking': { label: '烹饪', order: 7 },
    '/action_types/brewing': { label: '冲泡', order: 8 }
  };

  const ALCHEMY_LIFE_META = {
    '/actions/alchemy/coinify': { label: '点金', order: 9 },
    '/actions/alchemy/transmute': { label: '转换', order: 10 },
    '/actions/alchemy/decompose': { label: '分解', order: 11 }
  };

  const ACTION_ZH = {
    'Coinify': '点金',
    'Transmute': '转换',
    'Decompose': '分解'
  };

  const COW_ZH = {
    'Cow': '奶牛',
    'Verdant Cow': '翠绿奶牛',
    'Azure Cow': '蔚蓝奶牛',
    'Burble Cow': '深紫奶牛',
    'Crimson Cow': '深红奶牛',
    'Unicow': '彩虹奶牛',
    'Holy Cow': '圣牛'
  };

  const FORAGE_ZH = {
    'farmland': '农场',
    'shimmering lake': '波光湖',
    'misty forest': '迷失森林',
    'burble beach': '深紫沙滩',
    'silly cow valley': '傻牛谷',
    'olympus mons': '奥林匹斯山',
    'asteroid belt': '小行星带'
  };

  const ZONE_ZH = {
    'Smelly Planet': '臭臭星球',
    'Swamp Planet': '沼泽星球',
    'Aqua Planet': '海洋星球',
    'Jungle Planet': '丛林星球',
    'Gobo Planet': '哥布林星球',
    'Planet Of The Eyes': '眼球星球',
    "Sorcerer's Tower": '巫师之塔',
    'Bear With It': '熊熊星球',
    'Golem Cave': '魔像洞穴',
    'Twilight Zone': '暮光之地',
    'Infernal Abyss': '地狱深渊'
  };

  const DUNGEON_ZH = {
    'Chimerical Den': '奇幻洞穴',
    'Sinister Circus': '阴森马戏团',
    'Enchanted Fortress': '秘法要塞',
    'Pirate Cove': '海盗基地'
  };

  const MONSTER_ZH = {
    'Fly': '苍蝇',
    'Jerry': '杰瑞',
    'Skunk': '臭鼬',
    'Porcupine': '豪猪',
    'Slimy': '史莱姆',
    'Frogger': '青蛙',
    'Thnake': '蛇',
    'Swampy': '蜘蛛',
    'Sherlock': '鳄鱼',
    'Giant Shoebill': '大鲸头鹳',
    'Gary': '蜗牛',
    'I Pinch': '螃蟹',
    'Aquahorse': '海马',
    'Nom Nom': '鲫鱼',
    'Turuto': '乌龟',
    'Marine Huntress': '海洋猎手',
    'Jungle Sprite': '丛林精灵',
    'Myconid': '蘑菇人',
    'Treant': '树人',
    'Centaur Archer': '半人马弓箭手',
    'Luna Empress': '月神蝴蝶',
    'Stabby': '哥布林穿刺手',
    'Slashy': '哥布林战士',
    'Smashy': '哥布林大锤手',
    'Shooty': '哥布林弓箭手',
    'Boomy': '哥布林法师',
    'Gobo Chieftain': '哥布林酋长',
    'Eye': '独眼',
    'Eyes': '竖眼',
    'Veyes': '复眼',
    'The Watcher': '观察者',
    'Novice Sorcerer': '新手巫师',
    'Ice Sorcerer': '冰霜巫师',
    'Flame Sorcerer': '火焰巫师',
    'Elementalist': '元素法师',
    'Chronofrost Sorcerer': '时空霜巫',
    'Gummy Bear': '果冻熊',
    'Panda': '熊猫',
    'Black Bear': '黑熊',
    'Grizzly Bear': '灰熊',
    'Polar Bear': '北极熊',
    'Red Panda': '小熊猫',
    'Magnetic Golem': '磁力魔像',
    'Stalactite Golem': '钟乳石魔像',
    'Granite Golem': '花岗岩魔像',
    'Crystal Colossus': '水晶巨像',
    'Zombie': '僵尸',
    'Vampire': '吸血鬼',
    'Werewolf': '狼人',
    'Dusk Revenant': '黄昏亡灵',
    'Abyssal Imp': '深渊小鬼',
    'Soul Hunter': '灵魂猎手',
    'Infernal Warlock': '地狱术士',
    'Demonic Overlord': '恶魔霸主'
  };

  const MONSTER_DROPS = {"/monsters/abyssal_imp":["/items/red_tea_leaf","/items/emp_tea_leaf","/items/abyssal_essence","/items/quick_aid","/items/firestorm","/items/fireball","/items/large_treasure_chest"],"/monsters/acrobat":["/items/large_treasure_chest"],"/monsters/alligator":["/items/reptile_hide","/items/blueberry","/items/blackberry","/items/apple","/items/orange","/items/gator_vest","/items/swamp_essence","/items/scratch","/items/small_treasure_chest"],"/monsters/anchor_shark":["/items/large_treasure_chest"],"/monsters/aquahorse":["/items/orange","/items/plum","/items/pearl","/items/aqua_essence","/items/aqua_arrow","/items/small_treasure_chest"],"/monsters/black_bear":["/items/beast_hide","/items/mooberry","/items/marsberry","/items/spaceberry","/items/black_tea_leaf","/items/red_tea_leaf","/items/emp_tea_leaf","/items/black_bear_fluff","/items/bear_essence","/items/frenzy","/items/medium_treasure_chest"],"/monsters/brine_marksman":["/items/large_treasure_chest"],"/monsters/butterjerry":["/items/large_treasure_chest"],"/monsters/captain_fishhook":["/items/large_treasure_chest"],"/monsters/centaur_archer":["/items/beast_hide","/items/black_tea_leaf","/items/burble_tea_leaf","/items/amber","/items/centaur_hoof","/items/jungle_essence","/items/elusiveness","/items/rain_of_arrows","/items/quick_shot","/items/medium_treasure_chest"],"/monsters/chronofrost_sorcerer":["/items/sorcerers_sole","/items/chrono_sphere","/items/frost_sphere","/items/sorcerer_essence","/items/heal","/items/elemental_affinity","/items/frost_surge","/items/ice_spear","/items/mystic_aura","/items/orange_key_fragment","/items/basic_magic_charm","/items/advanced_magic_charm","/items/large_treasure_chest"],"/monsters/crab":["/items/orange","/items/plum","/items/crab_pincer","/items/aqua_essence","/items/smack","/items/small_treasure_chest"],"/monsters/crystal_colossus":["/items/garnet","/items/jade","/items/amethyst","/items/colossus_core","/items/golem_essence","/items/toughness","/items/spike_shell","/items/puncture","/items/impale","/items/invincible","/items/stone_key_fragment","/items/basic_defense_charm","/items/basic_melee_charm","/items/advanced_defense_charm","/items/advanced_melee_charm","/items/large_treasure_chest"],"/monsters/demonic_overlord":["/items/demonic_core","/items/abyssal_essence","/items/toughness","/items/firestorm","/items/flame_blast","/items/fireball","/items/mystic_aura","/items/burning_key_fragment","/items/basic_intelligence_charm","/items/basic_magic_charm","/items/advanced_intelligence_charm","/items/advanced_magic_charm","/items/large_treasure_chest"],"/monsters/deranged_jester":["/items/large_treasure_chest"],"/monsters/dodocamel":["/items/large_treasure_chest"],"/monsters/dusk_revenant":["/items/moonstone","/items/revenant_anima","/items/twilight_essence","/items/vampirism","/items/steady_shot","/items/silencing_shot","/items/rain_of_arrows","/items/critical_aura","/items/dark_key_fragment","/items/basic_attack_charm","/items/basic_ranged_charm","/items/advanced_attack_charm","/items/advanced_ranged_charm","/items/large_treasure_chest"],"/monsters/elementalist":["/items/dragon_fruit","/items/silk_fabric","/items/radiant_fiber","/items/sorcerers_sole","/items/tome_of_the_elements","/items/sorcerer_essence","/items/elemental_affinity","/items/ice_spear","/items/flame_blast","/items/revive","/items/large_treasure_chest"],"/monsters/enchanted_bishop":["/items/large_treasure_chest"],"/monsters/enchanted_king":["/items/large_treasure_chest"],"/monsters/enchanted_knight":["/items/large_treasure_chest"],"/monsters/enchanted_pawn":["/items/large_treasure_chest"],"/monsters/enchanted_queen":["/items/large_treasure_chest"],"/monsters/enchanted_rook":["/items/large_treasure_chest"],"/monsters/eye":["/items/azure_cheese","/items/burble_cheese","/items/crimson_cheese","/items/strawberry","/items/mooberry","/items/marsberry","/items/plum","/items/peach","/items/dragon_fruit","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/red_tea_leaf","/items/eyessence","/items/precision","/items/medium_treasure_chest"],"/monsters/eyes":["/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/red_tea_leaf","/items/goggles","/items/eyessence","/items/precision","/items/medium_treasure_chest"],"/monsters/flame_sorcerer":["/items/peach","/items/bamboo_fabric","/items/flaming_cloth","/items/sorcerers_sole","/items/sorcerer_essence","/items/flame_blast","/items/fireball","/items/medium_treasure_chest"],"/monsters/fly":["/items/blue_key_fragment","/items/small_treasure_chest"],"/monsters/frog":["/items/egg","/items/green_tea_leaf","/items/black_tea_leaf","/items/swamp_essence","/items/smack","/items/small_treasure_chest"],"/monsters/giant_shoebill":["/items/swamp_essence","/items/shoebill_feather","/items/elusiveness","/items/sweep","/items/smack","/items/speed_aura","/items/green_key_fragment","/items/basic_stamina_charm","/items/advanced_stamina_charm","/items/medium_treasure_chest"],"/monsters/gobo_boomy":["/items/gobo_hide","/items/cotton_fabric","/items/linen_fabric","/items/green_tea_leaf","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/gobo_boomstick","/items/gobo_essence","/items/fireball","/items/revive","/items/small_treasure_chest"],"/monsters/gobo_chieftain":["/items/gobo_hide","/items/gobo_rag","/items/gobo_defender","/items/gobo_essence","/items/berserk","/items/puncture","/items/impale","/items/poke","/items/fierce_aura","/items/purple_key_fragment","/items/basic_attack_charm","/items/advanced_attack_charm","/items/large_treasure_chest"],"/monsters/gobo_shooty":["/items/gobo_hide","/items/orange","/items/plum","/items/peach","/items/green_tea_leaf","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/gobo_shooter","/items/gobo_essence","/items/flame_arrow","/items/small_treasure_chest"],"/monsters/gobo_slashy":["/items/gobo_hide","/items/blackberry","/items/strawberry","/items/mooberry","/items/black_tea_leaf","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/gobo_slasher","/items/gobo_essence","/items/cleave","/items/small_treasure_chest"],"/monsters/gobo_smashy":["/items/gobo_hide","/items/orange","/items/plum","/items/peach","/items/green_tea_leaf","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/gobo_smasher","/items/gobo_essence","/items/berserk","/items/small_treasure_chest"],"/monsters/gobo_stabby":["/items/gobo_hide","/items/burble_milk","/items/crimson_milk","/items/black_tea_leaf","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/gobo_stabber","/items/gobo_essence","/items/impale","/items/small_treasure_chest"],"/monsters/granite_golem":["/items/red_tea_leaf","/items/emp_tea_leaf","/items/garnet","/items/jade","/items/amethyst","/items/living_granite","/items/golem_essence","/items/provoke","/items/stunning_blow","/items/sweep","/items/invincible","/items/large_treasure_chest"],"/monsters/griffin":["/items/large_treasure_chest"],"/monsters/grizzly_bear":["/items/beast_hide","/items/mooberry","/items/marsberry","/items/spaceberry","/items/burble_tea_leaf","/items/red_tea_leaf","/items/emp_tea_leaf","/items/grizzly_bear_fluff","/items/bear_essence","/items/frenzy","/items/medium_treasure_chest"],"/monsters/gummy_bear":["/items/sugar","/items/apple_gummy","/items/orange_gummy","/items/plum_gummy","/items/peach_gummy","/items/dragon_fruit_gummy","/items/bear_essence","/items/frenzy","/items/medium_treasure_chest"],"/monsters/ice_sorcerer":["/items/peach","/items/bamboo_fabric","/items/icy_cloth","/items/sorcerers_sole","/items/sorcerer_essence","/items/ice_spear","/items/water_strike","/items/medium_treasure_chest"],"/monsters/infernal_warlock":["/items/red_tea_leaf","/items/emp_tea_leaf","/items/infernal_ember","/items/abyssal_essence","/items/firestorm","/items/flame_blast","/items/mystic_aura","/items/large_treasure_chest"],"/monsters/jackalope":["/items/large_treasure_chest"],"/monsters/juggler":["/items/large_treasure_chest"],"/monsters/jungle_sprite":["/items/cotton","/items/flax","/items/tome_of_healing","/items/jungle_essence","/items/heal","/items/entangle","/items/rejuvenate","/items/small_treasure_chest"],"/monsters/luna_empress":["/items/amber","/items/luna_wing","/items/jungle_essence","/items/rejuvenate","/items/elusiveness","/items/natures_veil","/items/toxic_pollen","/items/guardian_aura","/items/green_key_fragment","/items/basic_intelligence_charm","/items/advanced_intelligence_charm","/items/large_treasure_chest"],"/monsters/magician":["/items/large_treasure_chest"],"/monsters/magnetic_golem":["/items/red_tea_leaf","/items/emp_tea_leaf","/items/garnet","/items/jade","/items/amethyst","/items/magnet","/items/golem_essence","/items/stunning_blow","/items/large_treasure_chest"],"/monsters/manticore":["/items/large_treasure_chest"],"/monsters/marine_huntress":["/items/pearl","/items/marine_scale","/items/aqua_essence","/items/silencing_shot","/items/aqua_arrow","/items/rain_of_arrows","/items/mystic_aura","/items/blue_key_fragment","/items/basic_defense_charm","/items/advanced_defense_charm","/items/medium_treasure_chest"],"/monsters/myconid":["/items/cocoon","/items/black_tea_leaf","/items/burble_tea_leaf","/items/amber","/items/jungle_essence","/items/toxic_pollen","/items/small_treasure_chest"],"/monsters/nom_nom":["/items/blackberry","/items/strawberry","/items/orange","/items/plum","/items/green_tea_leaf","/items/black_tea_leaf","/items/burble_tea_leaf","/items/pearl","/items/aqua_essence","/items/impale","/items/small_treasure_chest"],"/monsters/novice_sorcerer":["/items/plum","/items/linen_fabric","/items/sorcerers_sole","/items/sorcerer_essence","/items/quick_aid","/items/water_strike","/items/medium_treasure_chest"],"/monsters/panda":["/items/beast_hide","/items/bamboo_branch","/items/wheat","/items/egg","/items/peach","/items/dragon_fruit","/items/star_fruit","/items/green_tea_leaf","/items/red_tea_leaf","/items/emp_tea_leaf","/items/panda_fluff","/items/bear_essence","/items/toughness","/items/medium_treasure_chest"],"/monsters/polar_bear":["/items/beast_hide","/items/crimson_milk","/items/rainbow_milk","/items/holy_milk","/items/moolong_tea_leaf","/items/red_tea_leaf","/items/emp_tea_leaf","/items/polar_bear_fluff","/items/bear_essence","/items/frenzy","/items/fierce_aura","/items/large_treasure_chest"],"/monsters/porcupine":["/items/rough_hide","/items/cotton","/items/green_tea_leaf","/items/quick_shot","/items/blue_key_fragment","/items/small_treasure_chest"],"/monsters/rabid_rabbit":["/items/large_treasure_chest"],"/monsters/rat":["/items/rough_hide","/items/wheat","/items/sugar","/items/cheese","/items/verdant_cheese","/items/azure_cheese","/items/poke","/items/blue_key_fragment","/items/small_treasure_chest"],"/monsters/red_panda":["/items/beast_hide","/items/red_panda_fluff","/items/bear_essence","/items/berserk","/items/frenzy","/items/maim","/items/cleave","/items/insanity","/items/brown_key_fragment","/items/basic_stamina_charm","/items/basic_melee_charm","/items/advanced_stamina_charm","/items/advanced_melee_charm","/items/large_treasure_chest"],"/monsters/sea_snail":["/items/wheat","/items/snail_shell","/items/green_tea_leaf","/items/black_tea_leaf","/items/burble_tea_leaf","/items/aqua_essence","/items/toughness","/items/small_treasure_chest"],"/monsters/skunk":["/items/rough_hide","/items/blueberry","/items/green_tea_leaf","/items/scratch","/items/blue_key_fragment","/items/small_treasure_chest"],"/monsters/slimy":["/items/apple","/items/green_tea_leaf","/items/minor_heal","/items/water_strike","/items/blue_key_fragment","/items/small_treasure_chest"],"/monsters/snake":["/items/reptile_hide","/items/egg","/items/snake_fang","/items/swamp_essence","/items/poke","/items/small_treasure_chest"],"/monsters/soul_hunter":["/items/umbral_leather","/items/red_tea_leaf","/items/emp_tea_leaf","/items/soul_fragment","/items/abyssal_essence","/items/silencing_shot","/items/flame_arrow","/items/critical_aura","/items/large_treasure_chest"],"/monsters/squawker":["/items/large_treasure_chest"],"/monsters/stalactite_golem":["/items/red_tea_leaf","/items/emp_tea_leaf","/items/garnet","/items/jade","/items/amethyst","/items/stalactite_shard","/items/golem_essence","/items/spike_shell","/items/toughness","/items/guardian_aura","/items/large_treasure_chest"],"/monsters/swampy":["/items/cocoon","/items/blueberry","/items/blackberry","/items/apple","/items/orange","/items/green_tea_leaf","/items/black_tea_leaf","/items/swamp_essence","/items/sweep","/items/small_treasure_chest"],"/monsters/the_kraken":["/items/large_treasure_chest"],"/monsters/the_watcher":["/items/eye_of_the_watcher","/items/eyessence","/items/precision","/items/steady_shot","/items/aqua_arrow","/items/flame_arrow","/items/speed_aura","/items/white_key_fragment","/items/basic_ranged_charm","/items/advanced_ranged_charm","/items/large_treasure_chest"],"/monsters/tidal_conjuror":["/items/large_treasure_chest"],"/monsters/treant":["/items/log","/items/birch_log","/items/cedar_log","/items/purpleheart_log","/items/ginkgo_log","/items/redwood_log","/items/arcane_log","/items/bamboo_branch","/items/amber","/items/treant_bark","/items/jungle_essence","/items/toxic_pollen","/items/entangle","/items/guardian_aura","/items/small_treasure_chest"],"/monsters/turtle":["/items/reptile_hide","/items/egg","/items/orange","/items/plum","/items/peach","/items/pearl","/items/turtle_shell","/items/aqua_essence","/items/toughness","/items/taunt","/items/small_treasure_chest"],"/monsters/vampire":["/items/umbral_hide","/items/red_tea_leaf","/items/emp_tea_leaf","/items/moonstone","/items/vampire_fang","/items/twilight_essence","/items/vampirism","/items/puncture","/items/fierce_aura","/items/large_treasure_chest"],"/monsters/veyes":["/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/red_tea_leaf","/items/magnifying_glass","/items/eyessence","/items/precision","/items/medium_treasure_chest"],"/monsters/werewolf":["/items/umbral_hide","/items/red_tea_leaf","/items/emp_tea_leaf","/items/moonstone","/items/werewolf_claw","/items/twilight_essence","/items/berserk","/items/maim","/items/insanity","/items/large_treasure_chest"],"/monsters/zombie":["/items/umbral_hide","/items/green_tea_leaf","/items/black_tea_leaf","/items/burble_tea_leaf","/items/moolong_tea_leaf","/items/red_tea_leaf","/items/emp_tea_leaf","/items/twilight_essence","/items/toughness","/items/maim","/items/natures_veil","/items/large_treasure_chest"],"/monsters/zombie_bear":["/items/large_treasure_chest"]};

  const NAME_OVERRIDES = {
    '/items/philosophers_mirror': '贤者之镜',
    '/items/pathbreaker_boots': '开路者靴',
    '/items/pathfinder_boots': '探路者靴',
    '/items/pathseeker_boots': '寻路者靴',
    '/items/pathbreaker_lodestone': '开路者磁石',
    '/items/pathfinder_lodestone': '探路者磁石',
    '/items/pathseeker_lodestone': '寻路者磁石',
    '/items/artificer_cape': '工匠披风',
    '/items/chance_cape': '机遇披风',
    '/items/culinary_cape': '烹饪披风',
    '/items/gatherer_cape': '采集披风',
    '/items/seal_of_action_speed': '行动速度封印',
    '/items/seal_of_attack_speed': '攻击速度封印',
    '/items/seal_of_cast_speed': '施法速度封印',
    '/items/seal_of_combat_drop': '战斗掉落封印',
    '/items/seal_of_critical_rate': '暴击率封印',
    '/items/seal_of_damage': '伤害封印',
    '/items/seal_of_efficiency': '效率封印',
    '/items/seal_of_gathering': '采集封印',
    '/items/seal_of_gourmet': '美食封印',
    '/items/seal_of_processing': '加工封印',
    '/items/seal_of_rare_find': '稀有发现封印',
    '/items/seal_of_wisdom': '智慧封印',
    '/items/labyrinth_essence': '迷宫精华',
    '/items/labyrinth_token': '迷宫代币',
    '/items/labyrinth_refinement_shard': '迷宫精炼碎片',
    '/items/labyrinth_refinement_chest': '迷宫精炼宝箱',
    '/items/purdoras_box_combat': '紫多拉之盒（战斗）',
    '/items/purdoras_box_skilling': '紫多拉之盒（生活）',
    '/items/basic_torch': '基础火把',
    '/items/advanced_torch': '高级火把',
    '/items/expert_torch': '专家火把',
    '/items/basic_shroud': '基础斗篷',
    '/items/advanced_shroud': '高级斗篷',
    '/items/expert_shroud': '专家斗篷',
    '/items/basic_beacon': '基础信标',
    '/items/advanced_beacon': '高级信标',
    '/items/expert_beacon': '专家信标',
    '/items/basic_food_crate': '基础食物箱',
    '/items/advanced_food_crate': '高级食物箱',
    '/items/expert_food_crate': '专家食物箱',
    '/items/basic_tea_crate': '基础茶箱',
    '/items/advanced_tea_crate': '高级茶箱',
    '/items/expert_tea_crate': '专家茶箱',
    '/items/basic_coffee_crate': '基础咖啡箱',
    '/items/advanced_coffee_crate': '高级咖啡箱',
    '/items/expert_coffee_crate': '专家咖啡箱'
  };

  // 2026-12 大更新新增内容的中文名兜底（运行时优先用游戏官方语言资源，这里防止资源抓取失败）
  const NEW_ZH_FALLBACK = {"items":{"/items/constellation_token":"星座代币","/items/guild_token":"公会代币","/items/green_guild_credit":"绿色公会信用点","/items/brown_guild_credit":"棕色公会信用点","/items/white_guild_credit":"白色公会信用点","/items/blue_guild_credit":"蓝色公会信用点","/items/purple_guild_credit":"紫色公会信用点","/items/red_guild_credit":"红色公会信用点","/items/silver_guild_credit":"银色公会信用点","/items/gold_guild_credit":"金色公会信用点","/items/constellation_chest":"星座宝箱","/items/constellation_refinement_chest":"星座精炼宝箱","/items/dragon_key_fragment":"巨龙钥匙碎片","/items/constellation_entry_key":"星座钥匙","/items/constellation_chest_key":"星座宝箱钥匙","/items/dragon_scale_coffee":"龙鳞咖啡","/items/taurus_slasher":"金牛关刀","/items/taurus_slasher_refined":"金牛关刀 ★","/items/explorers_watch":"探索家手环","/items/explorers_watch_refined":"探索家手环 ★","/items/orions_shield":"猎户盾","/items/orions_shield_refined":"猎户盾 ★","/items/explorers_hat":"探索家帽","/items/explorers_hat_refined":"探索家帽 ★","/items/explorers_gloves":"探索家手套","/items/explorers_gloves_refined":"探索家手套 ★","/items/gemini_gloves":"双子手套","/items/gemini_gloves_refined":"双子手套 ★","/items/explorers_boots":"探索家靴","/items/explorers_boots_refined":"探索家靴 ★","/items/talisman_belt":"符石腰带","/items/dragon_belt":"巨龙腰带","/items/orions_belt":"猎户腰带","/items/orions_belt_refined":"猎户腰带 ★","/items/eternal_milk":"永恒牛奶","/items/eternal_cheese":"永恒奶酪","/items/ancient_log":"远古原木","/items/ancient_lumber":"远古木板","/items/dragon_hide":"龙皮","/items/dragon_leather":"龙皮革","/items/ethereal_fiber":"空灵纤维","/items/ethereal_fabric":"空灵布料","/items/dragon_scale":"龙鳞","/items/dragon_claw":"龙爪","/items/elder_eye":"远古巨龙之眼","/items/gemini_sigil":"双子印记","/items/orions_light":"猎户之光","/items/orions_star":"猎户之星","/items/dracos_eye":"天龙之眼","/items/taurus_horn":"金牛之角","/items/constellation_refinement_shard":"星座精炼碎片","/items/explorers_compass":"探索家罗盘","/items/constellation_essence":"星座精华","/items/basic_talisman_core":"基础符石核心","/items/advanced_talisman_core":"高级符石核心","/items/expert_talisman_core":"专家符石核心","/items/creation_rune":"创造符文","/items/change_rune":"变化符文","/items/destruction_rune":"毁灭符文","/items/power_rune":"力量符文","/items/chaos_rune":"混沌符文","/items/purity_rune":"纯净符文","/items/balance_rune":"平衡符文","/items/infinity_rune":"无限符文","/items/reshaping_orb":"重塑灵珠","/items/reforging_orb":"重铸灵珠","/items/focus_orb":"专注灵珠","/items/mutation_orb":"突变灵珠","/items/exchange_orb":"置换灵珠","/items/attunement_orb":"调谐灵珠","/items/binding_orb":"锁定灵珠"},"actions":{"/actions/milking/eternal_holy_cow":"永恒神圣奶牛","/actions/foraging/ethereal_radiant_fiber":"空灵光辉纤维","/actions/woodcutting/ancient_arcane_tree":"远古奥秘树","/actions/cheesesmithing/taurus_slasher":"金牛关刀","/actions/cheesesmithing/eternal_cheese":"永恒奶酪","/actions/cheesesmithing/taurus_slasher_refined":"金牛关刀 ★","/actions/crafting/orions_shield":"猎户盾","/actions/crafting/ancient_lumber":"远古木板","/actions/crafting/basic_talisman_core":"基础符石核心","/actions/crafting/reshaping_orb":"重塑灵珠","/actions/crafting/constellation_entry_key":"星座钥匙","/actions/crafting/constellation_chest_key":"星座宝箱钥匙","/actions/crafting/explorers_watch":"探索家手环","/actions/crafting/reforging_orb":"重铸灵珠","/actions/crafting/focus_orb":"专注灵珠","/actions/crafting/orions_shield_refined":"猎户盾 ★","/actions/crafting/advanced_talisman_core":"高级符石核心","/actions/crafting/mutation_orb":"突变灵珠","/actions/crafting/exchange_orb":"置换灵珠","/actions/crafting/expert_talisman_core":"专家符石核心","/actions/crafting/attunement_orb":"调谐灵珠","/actions/crafting/explorers_watch_refined":"探索家手环 ★","/actions/crafting/binding_orb":"锁定灵珠","/actions/tailoring/gemini_gloves":"双子手套","/actions/tailoring/dragon_leather":"龙皮革","/actions/tailoring/ethereal_fabric":"空灵布料","/actions/tailoring/explorers_boots":"探索家靴","/actions/tailoring/explorers_hat":"探索家帽","/actions/tailoring/explorers_gloves":"探索家手套","/actions/tailoring/talisman_belt":"符石腰带","/actions/tailoring/gemini_gloves_refined":"双子手套 ★","/actions/tailoring/dragon_belt":"巨龙腰带","/actions/tailoring/explorers_boots_refined":"探索家靴 ★","/actions/tailoring/explorers_hat_refined":"探索家帽 ★","/actions/tailoring/explorers_gloves_refined":"探索家手套 ★","/actions/tailoring/orions_belt":"猎户腰带","/actions/tailoring/orions_belt_refined":"猎户腰带 ★","/actions/brewing/dragon_scale_coffee":"龙鳞咖啡","/actions/combat/frostfire_dragon":"冰火龙","/actions/combat/evergreen_dragon":"常青龙","/actions/combat/sky_dragon":"天空龙","/actions/combat/dragon_planet":"巨龙星球","/actions/combat/constellation_temple":"星座神殿"},"categories":{"/action_categories/foraging/mirage_nebula":"蜃景星云","/action_categories/crafting/talisman":"符石","/action_categories/tailoring/belt":"腰带","/action_categories/combat/dragon_planet":"巨龙星球"}};

  const DEFAULT_STATE = function () {
    return {
      version: 1,
      wishes: [],
      swaps: [],
      actions: [],
      settings: { wishBasis: 'a', swapBasis: 'b', dailyProfitM: 0 },
      ui: { sheet: 'wish' }
    };
  };

  let state = loadState();
  let saveTimer = null;
  let renderTimer = null;
  let renderDeferred = false;
  let inventoryRefreshTimer = null;
  let spriteBaseCache = null;
  let styleInjected = false;

  const rt = {
    startedAt: Date.now(),
    catalog: null,
    catalogSource: '',
    names: null,
    namesLoading: false,
    namesError: '',
    localeNames: null,
    localeIsZh: false,
    localeLoading: false,
    localeTimer: null,
    clientData: null,
    clientRaw: '',
    inventory: [],
    inventoryRaw: null,
    inventoryLoading: false,
    notice: '',
    gold: 0,
    inventoryAt: 0,
    market: null,
    marketAt: 0,
    loadingMarket: false,
    lastError: '',
    modal: null,
    priceEdit: null,
    enhEdit: null,
    actionData: null,
    nameCache: Object.create(null),
    invIndex: null,
    inventoryWs: null,
    listingsWs: null,
    inventorySource: '',
    loadedOnce: false,
    inventoryStale: false,
    inventoryStaleAt: 0,
    expandedActions: {},
    actionDraft: {
      tab: 'life',
      lifeType: '',
      lifeAction: '',
      lifeActionQuery: '',
      combatMode: 'solo',
      combatAction: '',
      combatQuery: '',
      tier: 0
    },
    tab: null,
    tablist: null,
    panelId: null,
    tabStyle: null,
    characterID: null,
    host: null,
    overlay: null,
    fab: null,
    fixed: false,
    boundLists: new WeakSet(),
    draft: {
      wish: { q: '', hrid: null, enh: 0, qty: 1 },
      swap: { q: '', hrid: null, enh: 0, qty: 1, all: false, loc: INV_LOC }
    }
  };

  /* ---------------------------- 工具 ---------------------------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function uid() {
    const c = pageWin.crypto || (typeof crypto !== 'undefined' ? crypto : null);
    if (c && c.randomUUID) return c.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  }

  function clampInt(v, min, max) {
    v = Math.floor(Number(v) || 0);
    if (v < min) v = min;
    if (v > max) v = max;
    return v;
  }

  function fmt(n) {
    if (n == null || Number.isNaN(Number(n))) return '—';
    n = Number(n);
    const abs = Math.abs(n);
    if (abs >= 1e12) return trim((n / 1e12).toFixed(2)) + 'T';
    if (abs >= 1e9) return trim((n / 1e9).toFixed(2)) + 'B';
    if (abs >= 1e6) return trim((n / 1e6).toFixed(2)) + 'M';
    if (abs >= 1e3) return trim((n / 1e3).toFixed(1)) + 'K';
    return String(Math.round(n));
  }

  function trim(s) {
    return String(s).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  }

  function fmtQty(n) {
    n = Number(n) || 0;
    const abs = Math.abs(n);
    if (abs >= 1e12) return trim((n / 1e12).toFixed(2)) + 'T';
    if (abs >= 1e9) return trim((n / 1e9).toFixed(2)) + 'B';
    if (abs >= 1e6) return trim((n / 1e6).toFixed(2)) + 'M';
    if (abs >= 1e3) return trim((n / 1e3).toFixed(2)) + 'K';
    return String(Math.round(n));
  }

  function customPriceOf(entry) {
    const n = Number(entry && entry.customPrice);
    return isFinite(n) && n > 0 ? n : null;
  }

  /* ---------------------------- 分享文案 ---------------------------- */

  // 时间短语：按「遥远档」挑一句，模板里用 {T} 占位
  // 时间短语：按「遥远档」挑一句，模板里用 {T} 占位
  // 这些短语会被嵌进句子中段，所以都写成能独立成小句的形式
  const SHARE_TIME = {
    near: ['就差最后一哆嗦', '再等一周', '临门一脚了', '马上就好', '一周内见分晓'],
    month: ['再熬一个月', '下个月见', '这个月能搞定', '一个月的事', '月底前有戏'],
    long: ['还得熬一阵', '得慢慢来', '日子还长', '几个月的活儿', '按季度算'],
    far: ['得按年算', '一时半会儿没戏', '遥遥无期', '想都不敢想', '这得靠毅力'],
    unknown: ['天数不敢算', '算不出来', '提天数伤感情', '随缘', '取决于我的良心']
  };

  // 总量文案：4 档 × 10 套
  // 结构统一为「想买什么 → 现在多少进度 → 吐槽」，{T} 只在约 1/3 的模板中使用
  const SHARE_TOTAL = {
    start: [
      '想买 {C} 件心愿，账 {V}，现在攒了 {N}%，剩下的全靠毅力',
      '心愿单 {V}，进度 {N}%，还差 {G}，才刚摸到起跑线',
      '想买的那 {C} 件，已攒 {N}%，{G} 的缺口，这个比例相当诚实',
      '{V} 的心愿单，攒到 {N}%，路还长，但我已经上路了',
      '想买 {C} 件，进度 {N}%，还差 {G}，{T}，先攒着',
      '心愿 {V}，目前 {N}%，{G} 的坑还没填，方向是对的',
      '{C} 件心愿，{V} 的账，现在 {N}%，起步慢不代表不跑',
      '想买 {C} 件，才攒 {N}%，还差 {G}，这不是穷，是刚开始',
      '心愿单 {V}，进度 {N}%，剩下的 {G} 我有的是耐心',
      '{V} 的心愿，攒了 {N}%，{G} 而已，我不慌'
    ],
    climb: [
      '想买 {C} 件心愿，已攒 {N}%，还差 {G}，看得见但摸不着',
      '心愿单 {V}，进度 {N}%，{G} 的缺口，我的耐心刚好够用',
      '想买 {C} 件，现在 {N}%，还剩 {G}，不快，但确实在动',
      '{V} 的心愿单，攒了 {N}%，差 {G}，这波不亏',
      '想买的那 {C} 件，{N}% 了，还差 {G}，{T}，稳住',
      '心愿 {V}，已攒 {N}%，{G} 而已，我扛得住',
      '{C} 件心愿，进度 {N}%，缺口 {G}，我的钱包正在加班',
      '想买 {C} 件，攒到 {N}%，还差 {G}，这个速度我能接受',
      '{V} 的心愿单，{N}% 了，剩 {G}，慢慢来也是一种进度',
      '想买 {C} 件，进度 {N}%，{G} 的缺口，方向对就不怕慢'
    ],
    half: [
      '想买 {C} 件心愿，已攒 {N}%，只差 {G}，这时候最容易手滑',
      '心愿单 {V}，进度 {N}%，{G} 就能收工，稳住别浪',
      '想买 {C} 件，已经 {N}%，剩 {G}，胜利在望，钱包在抖',
      '{V} 的心愿单，攒了 {N}%，还差 {G}，就差最后一哆嗦',
      '想买的那 {C} 件，{N}% 了，{G} 而已，这次是真的快到了',
      '心愿 {V}，已攒 {N}%，{G} 就能拿下，我已经闻到味道了',
      '{C} 件心愿，进度 {N}%，还剩 {G}，别在这时候乱花',
      '想买 {C} 件，攒到 {N}%，{G} 的缺口，我这心态相当稳',
      '{V} 的心愿单，{N}% 了，差 {G}，{T}，见分晓',
      '想买 {C} 件，已经 {N}%，{G} 收尾，不算贪心吧'
    ],
    done: [
      '想买 {C} 件心愿，全部拿下，千百次攒钱只为这一刻',
      '心愿单 {V}，攒够了，{C} 件一件不剩，钱包也清空了',
      '想买的那 {C} 件，全到手了，这钱花得踏实',
      '{V} 的心愿，拿下了，这次不用再算差额',
      '想买 {C} 件，{N}% 达成，下一步该换个更贵的了',
      '心愿 {V}，清零，钱包也清零，但值',
      '{C} 件心愿全部到手，攒钱这事我算是学会了',
      '想买 {C} 件，已完成，谁还敢说我乱花钱',
      '{V} 的心愿单，结算完毕，成绩漂亮',
      '想买的那 {C} 件，全都买了，这波我赢得漂亮'
    ]
  };

  // 单件文案：3 状态 × 10 套
  const SHARE_ITEM = {
    done: [
      '想买 {I}，已拿下，这钱花得踏实',
      '{I} 到手了，攒钱的快乐就这一下',
      '目标 {I}，已完成，下一个',
      '{I} 已入袋，不后悔，也不还价',
      '想买 {I}，买了，谁也别拦我',
      '{I} 拿下，这是我攒了最久的一件',
      '{I} 到手，钱包清了，心也安了',
      '想要 {I}，现在它是我的了',
      '{I} 已入手，进度条的终点真好看',
      '想买 {I}，已达成，这波操作没问题'
    ],
    progress: [
      '想买 {I}，已攒 {N}%，还差 {G}，慢慢来',
      '{I}，进度 {N}%，{G} 的缺口，还在攒',
      '想要 {I}，现在 {N}%，就差 {G}，差一口气',
      '想买 {I}，攒到 {N}%，{G} 而已，我扛得住',
      '{I}，{N}% 了，还差 {G}，{T}',
      '想要 {I}，进度 {N}%，剩 {G}，方向对就不怕慢',
      '想买 {I}，已攒 {N}%，{G} 的缺口，正在填',
      '{I}，{N}% 达成，还差 {G}，稳着来',
      '想要 {I}，攒了 {N}%，{G} 收尾，不算贪心吧',
      '想买 {I}，现在 {N}%，就差最后 {G}，别手滑'
    ],
    zero: [
      '想买 {I}，已攒 0%，还差 {G}，刚起步',
      '{I}，进度 0%，它在等我，我在等钱',
      '想要 {I}，还差 {G}，目前只够看它一眼',
      '想买 {I}，一分没攒，{G} 的缺口，先记着',
      '{I}，0%，{G} 的账，这钱包还没开张',
      '想要 {I}，进度 0%，{T}，反正我不急',
      '想买 {I}，还差 {G}，梦想总是要有的',
      '{I}，0%，{G} 而已，目标是拿来追的',
      '想要 {I}，一分钱没攒，但它值得',
      '想买 {I}，进度 0%，{G} 的坑，明天开始填'
    ]
  };

  // 记住上一条的整句，避免连续点到同一句（模板下标不同但整句可能相同）
  const shareRecent = [];
  // 记住上一次选中的模板 key，避免同一档位连续抽到同一条
  let lastSharePick = null;
  function rememberShare(text) {
    if (!text) return;
    shareRecent.push(text);
    if (shareRecent.length > 6) shareRecent.shift();
  }
  function shareRecentHas(text) {
    return shareRecent.indexOf(text) !== -1;
  }

  function pickShareTemplate(list, tag) {
    if (!list || !list.length) return '';
    let idx = Math.floor(Math.random() * list.length);
    const key = tag + '#' + idx;
    if (list.length > 1 && key === lastSharePick) {
      idx = (idx + 1) % list.length;
    }
    lastSharePick = tag + '#' + idx;
    return list[idx];
  }

  function pickTimePhrase() {
    const daily = Number(state.settings.dailyProfitM) || 0;
    if (!(daily > 0)) return pickShareTemplate(SHARE_TIME.unknown, 'tu');
    const ev = evaluate();
    const days = ev.days;
    if (days == null) return pickShareTemplate(SHARE_TIME.unknown, 'tu');
    if (days <= 7) return pickShareTemplate(SHARE_TIME.near, 'tn');
    if (days <= 30) return pickShareTemplate(SHARE_TIME.month, 'tm');
    if (days <= 365) return pickShareTemplate(SHARE_TIME.long, 'tl');
    return pickShareTemplate(SHARE_TIME.far, 'tf');
  }

  function fillShare(tpl, vars) {
    return String(tpl).replace(/\{([A-Z])\}/g, function (m, k) {
      return vars[k] != null ? String(vars[k]) : m;
    });
  }

  function totalShareText(ev) {
    if (!ev) ev = evaluate();
    if (!state.wishes.length) return '';
    const total = ev.totalWishValue || 0;
    const gap = ev.totalGap || 0;
    const pctNum = Math.round((ev.overall || 0) * 100);
    const vars = {
      V: fmt(total),
      G: fmt(gap),
      N: pctNum,
      C: state.wishes.length,
      T: pickTimePhrase()
    };
    let bucket;
    if (ev.overall >= 1) bucket = 'done';
    else if (pctNum < 10) bucket = 'start';
    else if (pctNum < 50) bucket = 'climb';
    else bucket = 'half';
    // 有物品无报价时，缺口不可信：只用不含 {G} 的模板
    let candidates = SHARE_TOTAL[bucket];
    if (ev.unpriced > 0) {
      const safe = candidates.filter(function (t) { return t.indexOf('{G}') === -1; });
      if (safe.length) candidates = safe;
    }
    // 用整句去重：最多尝试 8 次，避免连续两次生成同一句
    let text = '';
    for (let i = 0; i < 8; i++) {
      text = fillShare(pickShareTemplate(candidates, 'total' + bucket), vars);
      if (!shareRecentHas(text)) break;
    }
    rememberShare(text);
    return text;
  }

  function itemShareText(row) {
    if (!row) return '';
    const name = displayName(row.hrid, row.enh);
    const vars = {
      I: name,
      G: row.gap == null ? '—' : fmt(row.gap),
      N: Math.round((row.progress || 0) * 100),
      T: pickTimePhrase()
    };
    let bucket;
    if (row.progress >= 1) bucket = 'done';
    else if (row.progress > 0) bucket = 'progress';
    else bucket = 'zero';
    let pool = SHARE_ITEM[bucket];
    if (row.gap == null) {
      const safe = pool.filter(function (t) { return t.indexOf('{G}') === -1; });
      if (safe.length) pool = safe;
    }
    let text = '';
    for (let i = 0; i < 8; i++) {
      text = fillShare(pickShareTemplate(pool, 'item' + bucket), vars);
      if (!shareRecentHas(text)) break;
    }
    rememberShare(text);
    return text;
  }

  /**
   * 把文案写入游戏聊天输入框（覆盖，不追加）。
   * 找不到输入框时静默不做任何处理。
   * 返回是否写入成功（仅用于内部判断，不向用户提示）。
   */
  /**
   * 找到游戏聊天输入框。
   * 游戏 DOM：<input type="text" class="ChatPanel_chatInput__xxxx">，
   * 类名是 CSS Modules（带哈希后缀），所以要用 *= 子串匹配。
   */
  function findChatInput() {
    const sels = [
      'input[class*="chatInput"]',
      'textarea[class*="chatInput"]',
      'input[class*="ChatInput"]',
      'textarea[class*="ChatInput"]',
      'input[placeholder*="输入消息"]',
      'input[placeholder*="Enter message"]',
      'textarea[placeholder*="输入消息"]',
      'textarea[placeholder*="Enter message"]'
    ];
    for (let i = 0; i < sels.length; i++) {
      let el = null;
      try { el = document.querySelector(sels[i]); } catch (e) { el = null; }
      if (el && !(rt.overlay && rt.overlay.contains(el))) return el;
    }
    // 兜底：任何在聊天容器里的文本输入框
    try {
      const all = document.querySelectorAll('input[type="text"], input:not([type]), textarea');
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (rt.overlay && rt.overlay.contains(el)) continue;
        if (el.closest && el.closest('[class*="chat" i]')) return el;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  /**
   * 把文案写入游戏聊天输入框（覆盖，不追加）。
   * 找不到输入框时静默返回 false，不提示不报错。
   */
  function insertToChat(text) {
    if (!text) return false;
    const input = findChatInput();
    if (!input) return false;
    try {
      const proto = (typeof HTMLTextAreaElement !== 'undefined' && input instanceof HTMLTextAreaElement)
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value');
      if (setter && setter.set) setter.set.call(input, text);
      else input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      try { input.setSelectionRange(text.length, text.length); } catch (e) { /* ignore */ }
      return true;
    } catch (e) {
      return false;
    }
  }

  function priceCellHtml(kind, entry, basisValue) {
    const editing = rt.priceEdit && rt.priceEdit.kind === kind && rt.priceEdit.id === entry.id;
    if (editing) {
      return '<input class="mwi-input mwi-price-input" type="number" min="0" step="1" ' +
        'data-role="price-input" data-kind="' + kind + '" data-id="' + esc(entry.id) + '" ' +
        'value="' + esc(rt.priceEdit.value) + '" placeholder="自定义" autofocus>';
    }
    const custom = customPriceOf(entry);
    return '<button class="mwi-price-btn" data-act="edit-price" data-kind="' + kind +
      '" data-id="' + esc(entry.id) + '" title="' +
      esc(custom ? fmt(custom) + '（自定义，点击修改）' : '点击设置自定义价格') + '">' +
      (custom == null ? '自定' : fmt(custom)) + '</button>';
  }

  function pct(x) {
    x = Math.max(0, Math.min(1, Number(x) || 0));
    return (x * 100).toFixed(1) + '%';
  }

  // 该物品可强化的最大等级（装备 20，普通物品 0）
  function maxEnhOf(hrid) {
    const item = rt.catalog ? rt.catalog[hrid] : null;
    return item ? (Number(item.maxEnh) || 0) : 0;
  }

  /**
   * 心愿表的「强化」单元格。
   * 装备可点击修改（0 ~ maxEnh）；普通物品置灰显示 —，不可修改。
   */
  function enhCellHtml(row) {
    const maxEnh = maxEnhOf(row.hrid);
    if (maxEnh <= 0) {
      // 普通物品：置灰不可改
      return '<span class="mwi-enh-disabled" title="普通物品无法强化">—</span>';
    }
    const editing = rt.enhEdit && rt.enhEdit.id === row.id;
    if (editing) {
      return '<input class="mwi-input mwi-enh-input" type="number" min="0" max="' + maxEnh + '" step="1" ' +
        'data-role="enh-input" data-id="' + esc(row.id) + '" ' +
        'value="' + esc(rt.enhEdit.value) + '" placeholder="0-' + maxEnh + '" autofocus>';
    }
    return '<button class="mwi-enh-btn" data-act="edit-enh" data-id="' + esc(row.id) + '" title="' +
      esc('当前 +' + (row.enh || 0) + '，点击修改（0-' + maxEnh + '）') + '">+' + (row.enh || 0) + '</button>';
  }

  function formatDate(ts) {
    const d = new Date(ts);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function nameOverride(hrid) {
    if (NAME_OVERRIDES[hrid]) return NAME_OVERRIDES[hrid];
    if (hrid.length > 8 && hrid.slice(-8) === '_refined') {
      const base = NAME_OVERRIDES[hrid.slice(0, -8)];
      if (base) return base + ' ★';
    }
    return '';
  }

  function zhName(hrid) {
    // 优先使用游戏官方本地化名称（自动覆盖新版本新增的装备 / 采集产物）
    const loc = rt.localeNames && rt.localeNames.itemNames && rt.localeNames.itemNames[hrid];
    if (loc && rt.localeIsZh) return loc;
    const fb = NEW_ZH_FALLBACK.items && NEW_ZH_FALLBACK.items[hrid];
    if (fb) return fb;
    const ov = nameOverride(hrid);
    if (ov) return ov;
    if (rt.nameCache[hrid] !== undefined) return rt.nameCache[hrid];
    const it = rt.catalog && rt.catalog[hrid];
    const v = (rt.names && rt.names[hrid]) || (it && it.nameZh) || loc || '';
    rt.nameCache[hrid] = v;
    return v;
  }

  function displayName(hrid, enh) {
    const it = rt.catalog && rt.catalog[hrid];
    const zh = zhName(hrid);
    const base = zh || (it && it.name) || hrid.replace('/items/', '');
    return enh > 0 ? base + '+' + enh : base;
  }

  function spriteBase() {
    if (spriteBaseCache) return spriteBaseCache;
    const nodes = document.querySelectorAll('use');
    for (let i = 0; i < nodes.length; i++) {
      const href = nodes[i].getAttribute('href') || nodes[i].getAttribute('xlink:href') || '';
      if (href.indexOf('items_sprite') !== -1) {
        spriteBaseCache = href.split('#')[0];
        return spriteBaseCache;
      }
    }
    return null;
  }

  function icon(hrid) {
    const base = spriteBase();
    if (!base) return '<span class="mwi-icon-ph">?</span>';
    return '<svg class="mwi-sv-icon" aria-hidden="true"><use href="' + esc(base) + '#' + esc(hrid.replace('/items/', '')) + '"></use></svg>';
  }

  // 带「点击去市场」的图标：data-act="goto-market"，由 onClick 分派
  function iconLink(hrid, enh, title) {
    return '<span class="mwi-icon-link" data-act="goto-market" data-hrid="' + esc(hrid) +
      '" data-enh="' + (Number(enh) || 0) + '" title="' + esc(title || '点击查看市场') + '">' +
      icon(hrid) + '</span>';
  }

  /* ---------------------------- 跳转市场 ---------------------------- */

  // 取游戏全局对象（不同版本挂在 mwi / game / __game 上）
  function gameObj() {
    try {
      if (typeof pageWin.mwi !== 'undefined' && pageWin.mwi) return pageWin.mwi;
    } catch (e) { /* ignore */ }
    return null;
  }

  /**
   * 打开游戏市场并定位到指定物品。多层策略依次尝试：
   *  1. 游戏内部 handler（mwi.game.handleGoToMarketplace / goToMarketplace）
   *  2. 点击「市场」主页面页签
   *  3. 面板出现后往搜索框填入物品名
   * 任何一步失败都不报错，只在最后仍没打开市场时给出提示。
   */
  function gotoMarket(hrid, enh) {
    if (!hrid) return;
    const name = displayName(hrid, enh || 0);

    // 策略 1：游戏内部 handler（最快、最精确）
    if (tryGameMarketHandler(hrid, enh)) return;

    // 策略 2：点击市场页签
    const marketTab = findMainTabByName(/市场|Market/i);
    if (!marketTab) {
      showNotice('未找到市场页签，请手动打开市场');
      return;
    }
    const selected = marketTab.classList.contains('Mui-selected') ||
      marketTab.getAttribute('aria-selected') === 'true';
    if (!selected) marketTab.click();
    // 面板渲染后再填搜索框；多次尝试覆盖慢渲染
    [120, 300, 700, 1200].forEach(function (delay) {
      setTimeout(function () { fillMarketSearch(name); }, delay);
    });
  }

  // 在主 tablist 里按文字找页签（只看直接子级，避免命中内部 sheet）
  function findMainTabByName(re) {
    const list = rt.tablist || findTablist();
    if (!list) return null;
    const tabs = list.querySelectorAll('[role="tab"]');
    for (let i = 0; i < tabs.length; i++) {
      if (!isMainNavTab(tabs[i])) continue;
      const txt = (tabs[i].textContent || '').trim();
      if (re.test(txt)) return tabs[i];
    }
    return null;
  }

  // 尝试调用游戏内部的市场跳转 handler
  function tryGameMarketHandler(hrid, enh) {
    const g = gameObj();
    if (!g || !g.game) return false;
    const names = ['handleGoToMarketplace', 'goToMarketplace', 'openMarketplace', 'handleGoToMarket'];
    for (let i = 0; i < names.length; i++) {
      const fn = g.game[names[i]];
      if (typeof fn !== 'function') continue;
      // 不同版本签名不同，逐个尝试
      const argsList = [[hrid, enh || 0], [hrid], [hrid.replace('/items/', ''), enh || 0]];
      for (let a = 0; a < argsList.length; a++) {
        try {
          fn.apply(g.game, argsList[a]);
          return true;
        } catch (e) { /* 换下一种签名 */ }
      }
    }
    return false;
  }

  function findMarketSearch() {
    const sels = [
      '[class*="MarketplacePanel"] input[type="search"]',
      '[class*="MarketplacePanel"] input[placeholder]',
      '[class*="MarketplacePanel"] input:not([type="checkbox"]):not([type="radio"])',
      '[class*="marketplace"] input[type="search"]',
      'input[placeholder*="物品"]',
      'input[placeholder*="搜索"]',
      'input[placeholder*="Search" i]',
      'input[placeholder*="Filter" i]'
    ];
    for (let i = 0; i < sels.length; i++) {
      let el = null;
      try { el = document.querySelector(sels[i]); } catch (e) { el = null; }
      if (el && !(rt.overlay && rt.overlay.contains(el))) return el;
    }
    // 兜底：市场面板内所有可见文本输入里取第一个
    try {
      const panel = document.querySelector('[class*="MarketplacePanel"]');
      if (panel) {
        const inputs = panel.querySelectorAll('input, textarea');
        for (let i = 0; i < inputs.length; i++) {
          const t = String(inputs[i].type || '').toLowerCase();
          if (t === 'checkbox' || t === 'radio') continue;
          if (inputs[i].offsetParent === null) continue;
          if (rt.overlay && rt.overlay.contains(inputs[i])) continue;
          return inputs[i];
        }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function fillMarketSearch(text) {
    const input = findMarketSearch();
    if (!input || !text) return false;
    try {
      const proto = (typeof HTMLTextAreaElement !== 'undefined' && input instanceof HTMLTextAreaElement)
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value');
      if (setter && setter.set) setter.set.call(input, text);
      else input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      try { input.setSelectionRange(text.length, text.length); } catch (e) { /* ignore */ }
      return true;
    } catch (e) {
      return false;
    }
  }

  // 自检：输出市场跳转相关 DOM，便于排查选择器
  function diagMarket() {
    const out = {};
    try {
      const panel = document.querySelector('[class*="MarketplacePanel"]');
      out.panelFound = !!panel;
      out.panelClass = panel ? panel.className : null;
      if (panel) {
        const inputs = panel.querySelectorAll('input, textarea');
        out.inputs = [];
        for (let i = 0; i < inputs.length; i++) {
          const el = inputs[i];
          out.inputs.push({
            tag: el.tagName,
            type: el.type,
            placeholder: el.placeholder,
            cls: el.className,
            visible: el.offsetParent !== null
          });
        }
      } else {
        // 没有面板时，列出所有可能相关的类名
        const all = document.querySelectorAll('[class*="arket"]');
        out.suspects = [];
        for (let i = 0; i < all.length && i < 12; i++) {
          out.suspects.push(all[i].className);
        }
      }
      const g = gameObj();
      out.hasMwi = !!g;
      out.hasGame = !!(g && g.game);
      out.marketHandlers = [];
      if (g && g.game) {
        for (const k in g.game) {
          if (/market/i.test(k) && typeof g.game[k] === 'function') out.marketHandlers.push(k);
        }
      }
    } catch (e) {
      out.error = String(e && e.message ? e.message : e);
    }
    console.log('[攒钱] 市场跳转诊断', out);
    return out;
  }

  function isOverlayEditing() {
    const a = document.activeElement;
    if (!a || !rt.overlay || !rt.overlay.contains(a)) return false;
    return a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || !!a.isContentEditable;
  }

  function scheduleRender() {
    // 正在输入框（尤其中文输入法组词）时，不重建整个面板：
    // 否则会打断输入法组词、收起搜索结果，新物品刚同步进来时就会表现为「搜不到」。
    // 库存等数据已经先写入 rt，等失焦后再统一刷新界面即可。
    if (isOverlayEditing()) {
      renderDeferred = true;
      if (renderTimer) { clearTimeout(renderTimer); renderTimer = null; }
      return;
    }
    renderDeferred = false;
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(function () {
      renderTimer = null;
      render();
    }, 50);
  }

  /* ---------------------------- 状态 ---------------------------- */

  function loadState() {
    try {
      const s = readStore(KEY, null);
      if (!s) return DEFAULT_STATE();
      const d = DEFAULT_STATE();
      const settings = Object.assign({}, d.settings, s.settings || {});
      if (settings.wishBasis !== 'a' && settings.wishBasis !== 'b') settings.wishBasis = 'a';
      if (settings.swapBasis !== 'a' && settings.swapBasis !== 'b') settings.swapBasis = 'b';
      function norm(arr, opts) {
        if (!Array.isArray(arr)) return [];
        const keepAll = !!(opts && opts.keepAll);
        return arr.filter(function (x) { return x && x.hrid; }).map(function (x) {
          const all = keepAll ? !!x.all : false;
          const loc = keepAll ? (isSwapLoc(x.loc) ? x.loc : INV_LOC) : undefined;
          const cp = Number(x.customPrice);
          const actionIds = Array.isArray(x.actionIds) ? x.actionIds.filter(Boolean) : (x.actionId ? [x.actionId] : []);
          let qty = Math.floor(Number(x.qty));
          if (!isFinite(qty)) qty = all ? 0 : 1;
          if (qty < 0) qty = 0;
          if (!all && qty < 1) qty = 1;
          return {
            id: x.id || uid(),
            hrid: x.hrid,
            enh: Number(x.enh) || 0,
            qty: qty,
            all: keepAll ? all : undefined,
            loc: loc,
            customPrice: isFinite(cp) && cp > 0 ? cp : null,
            actionIds: actionIds,
            manual: x.manual !== undefined ? !!x.manual : actionIds.length === 0
          };
        });
      }
      function normActions(arr) {
        if (!Array.isArray(arr)) return [];
        return arr.filter(function (x) { return x && x.actionHrid; }).map(function (x) {
          const kind = x.kind === 'combat' ? 'combat' : 'life';
          return {
            id: x.id || uid(),
            kind: kind,
            mode: x.mode || (kind === 'combat' ? 'solo' : 'life'),
            typeKey: x.typeKey || '',
            typeLabel: x.typeLabel || '',
            groupLabel: x.groupLabel || '',
            actionHrid: x.actionHrid,
            name: x.name || x.actionHrid,
            tier: Number(x.tier) || 0,
            maxDifficulty: Number(x.maxDifficulty) || 0,
            categoryHrid: x.categoryHrid || '',
            icon: x.icon || '',
            outputs: Array.isArray(x.outputs) ? x.outputs.filter(function (h) { return h && h.indexOf('/items/') === 0; }) : []
          };
        });
      }
      return {
        version: 1,
        wishes: norm(s.wishes),
        swaps: norm(s.swaps, { keepAll: true }),
        actions: normActions(s.actions),
        settings: settings,
        ui: Object.assign({}, d.ui, s.ui || {})
      };
    } catch (e) {
      return DEFAULT_STATE();
    }
  }

  function saveState() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        writeStore(KEY, state);
      } catch (e) {
        console.warn('[攒钱] 保存失败', e);
      }
    }, 300);
  }

  /* ---------------------------- 物品目录 ---------------------------- */

  function readCatalogCache() {
    try {
      const c = readStore(CATALOG_KEY, null);
      return c && c.data ? c.data : null;
    } catch (e) { return null; }
  }

  function buildCatalog(itemDetailMap) {
    const out = {};
    for (const hrid in itemDetailMap) {
      if (hrid.indexOf('/items/') !== 0) continue;
      const it = itemDetailMap[hrid];
      if (!it) continue;
      const maxEnh = it.equipmentDetail ? 20 : 0;
      out[hrid] = {
        name: it.name || hrid,
        nameZh: it.nameZh || '',
        tradable: !!it.isTradable,
        maxEnh: maxEnh,
        category: it.categoryHrid || '',
        icon: hrid.replace('/items/', '')
      };
    }
    try {
      writeStore(CATALOG_KEY, { ts: Date.now(), data: out });
    } catch (e) { /* 容量不足就算了 */ }
    return out;
  }

  function mapFromData(data, names) {
    function collect(raw, out, depth) {
      if (!raw || depth < 0) return;
      if (Array.isArray(raw) || typeof raw.values === 'function') {
        const vals = Array.from(raw.values ? raw.values() : raw);
        for (let i = 0; i < vals.length; i++) collect(vals[i], out, depth - 1);
        return;
      }
      if (typeof raw !== 'object') return;
      if (raw.hrid) { out[raw.hrid] = raw; return; }
      const keys = Object.keys(raw);
      for (let i = 0; i < keys.length; i++) collect(raw[keys[i]], out, depth - 1);
    }
    for (let i = 0; i < names.length; i++) {
      const raw = data && data[names[i]];
      if (!raw) continue;
      const out = {};
      collect(raw, out, 2);
      if (Object.keys(out).length) return out;
    }
    return {};
  }

  function addOutputHrid(out, hrid) {
    if (!hrid || hrid.indexOf('/items/') !== 0 || hrid === '/items/coin') return;
    const it = rt.catalog && rt.catalog[hrid];
    if (it && it.tradable === false) return;
    if (out.indexOf(hrid) === -1) out.push(hrid);
  }

  function addDropItems(out, table) {
    if (!Array.isArray(table)) return;
    for (let i = 0; i < table.length; i++) {
      if (table[i] && table[i].itemHrid) addOutputHrid(out, table[i].itemHrid);
    }
  }

  // 收集战斗区域的怪物刷新条目（保留 difficultyTier，用于按难度计算掉落）
  function collectSpawnEntries(raw, out, depth) {
    if (!raw || depth < 0) return;
    if (Array.isArray(raw) || typeof raw.values === 'function') {
      const vals = Array.from(raw.values ? raw.values() : raw);
      for (let i = 0; i < vals.length; i++) collectSpawnEntries(vals[i], out, depth - 1);
      return;
    }
    if (typeof raw !== 'object') return;
    if (raw.combatMonsterHrid) {
      out.push({
        hrid: raw.combatMonsterHrid,
        tier: Number(raw.difficultyTier) || 0
      });
      return;
    }
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] === 'rewardDropTable') continue;
      collectSpawnEntries(raw[keys[i]], out, depth - 1);
    }
  }

  function collectSpawnMonsters(raw, out, depth) {
    const entries = [];
    collectSpawnEntries(raw, entries, depth);
    for (let i = 0; i < entries.length; i++) {
      if (out.indexOf(entries[i].hrid) === -1) out.push(entries[i].hrid);
    }
  }

  // 游戏公式：min(1, (1 + 0.1*T) * (dropRate + dropRatePerDifficultyTier*T))
  function scaledDropRate(entry, tier) {
    if (!entry) return 0;
    const t = Number(tier) || 0;
    const base = Number(entry.dropRate) || 0;
    const per = Number(entry.dropRatePerDifficultyTier) || 0;
    return Math.min(1, (1 + 0.1 * t) * (base + per * t));
  }

  // 按难度收集掉落物：rate <= 0 的条目在该难度不会掉落，不能算进产出
  function addDropItemsAtTier(out, table, tier) {
    if (!Array.isArray(table)) return;
    for (let i = 0; i < table.length; i++) {
      const d = table[i];
      if (!d || !d.itemHrid) continue;
      // 没有 dropRate 字段（如某些静态产出表）按始终可得处理
      if (d.dropRate == null && d.dropRatePerDifficultyTier == null) {
        addOutputHrid(out, d.itemHrid);
        continue;
      }
      if (scaledDropRate(d, tier) > 1e-7) addOutputHrid(out, d.itemHrid);
    }
  }

  function actionOutputs(action, monsters, tier) {
    const hasTier = tier != null && isFinite(Number(tier));
    const T = hasTier ? Math.max(0, Number(tier) || 0) : 0;
    const out = [];
    // 生活动作（采集/制作）没有难度概念：保留全部产出一项不落
    function addTable(table) {
      if (hasTier) addDropItemsAtTier(out, table, T);
      else addDropItems(out, table);
    }
    addTable(action.dropTable);
    addTable(action.essenceDropTable);
    addDropItems(out, action.rareDropTable);
    if (Array.isArray(action.outputItems)) {
      for (let i = 0; i < action.outputItems.length; i++) {
        if (action.outputItems[i]) addOutputHrid(out, action.outputItems[i].itemHrid);
      }
    }
    if (action.combatZoneInfo) {
      const entries = [];
      collectSpawnEntries(action.combatZoneInfo.fightInfo, entries, 4);
      collectSpawnEntries(action.combatZoneInfo.dungeonInfo, entries, 4);
      const seen = {};
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (!e.hrid || seen[e.hrid]) continue;
        seen[e.hrid] = true;
        const effTier = e.tier + T;   // 游戏：spawn.difficultyTier + 选择的难度
        const m = monsters[e.hrid];
        if (m) {
          if (hasTier) addDropItemsAtTier(out, m.dropTable, effTier);
          else addDropItems(out, m.dropTable);
          addDropItems(out, m.rareDropTable);   // 稀有不随难度缩放
        }
        if (!m && MONSTER_DROPS[e.hrid]) {
          // 内置兜底表没有难度信息，只能按始终可得处理
          const fallback = MONSTER_DROPS[e.hrid];
          for (let j = 0; j < fallback.length; j++) addOutputHrid(out, fallback[j]);
        }
      }
      // 地牢奖励表也按难度缩放
      const dr = action.combatZoneInfo.dungeonInfo && action.combatZoneInfo.dungeonInfo.rewardDropTable;
      if (hasTier) addDropItemsAtTier(out, dr, T);
      else addDropItems(out, dr);
    }
    return out;
  }

  function combatNameZh(name) {
    return MONSTER_ZH[name] || ZONE_ZH[name] || DUNGEON_ZH[name] || ACTION_ZH[name] || name;
  }

  function actionNameByEnglish(name) {
    if (!name) return '';
    if (ACTION_ZH[name]) return ACTION_ZH[name];
    if (COW_ZH[name]) return COW_ZH[name];
    const forage = FORAGE_ZH[String(name).toLowerCase()];
    if (forage) return forage;
    const hrid = rt.itemByName && rt.itemByName[String(name).toLowerCase()];
    if (hrid) {
      const zh = zhName(hrid);
      if (zh && zh.indexOf('/items/') !== 0) return zh;
    }
    return name;
  }

  function actionZhName(a) {
    if (!a) return '';
    const hrid = a.hrid || a.actionHrid || '';
    const loc = rt.localeNames && rt.localeNames.actionNames && rt.localeNames.actionNames[hrid];
    if (loc && rt.localeIsZh) return loc;
    const fb = NEW_ZH_FALLBACK.actions && NEW_ZH_FALLBACK.actions[hrid];
    if (fb) return fb;
    if (a.nameZh) return a.nameZh;
    return actionNameByEnglish(a.name || hrid) || loc || '';
  }

  function officialActionName(hrid, fallback) {
    const loc = rt.localeNames && rt.localeNames.actionNames && rt.localeNames.actionNames[hrid];
    if (loc && rt.localeIsZh) return loc;
    const fb = NEW_ZH_FALLBACK.actions && NEW_ZH_FALLBACK.actions[hrid];
    if (fb) return fb;
    return fallback || loc || '';
  }

  function officialActionTypeName(hrid) {
    const loc = rt.localeNames && rt.localeNames.actionTypeNames && rt.localeNames.actionTypeNames[hrid];
    return loc && rt.localeIsZh ? loc : '';
  }

  function officialCategoryName(hrid, catEnglish, fallbackNameZh) {
    const loc = rt.localeNames && rt.localeNames.actionCategoryNames && rt.localeNames.actionCategoryNames[hrid];
    if (loc && rt.localeIsZh) return loc;
    const fb = NEW_ZH_FALLBACK.categories && NEW_ZH_FALLBACK.categories[hrid];
    if (fb) return fb;
    return ZONE_ZH[catEnglish] || fallbackNameZh || loc || catEnglish || '';
  }

  function buildActionData(data) {
    const actions = mapFromData(data, ['actionDetailMap', 'actionDetailMaps', 'actions', 'actionMap']);
    const types = mapFromData(data, ['actionTypeDetailMap', 'actionTypeDetailMaps', 'actionTypeMap', 'actionTypes']);
    const categories = mapFromData(data, ['actionCategoryDetailMap', 'actionCategoryDetailMaps', 'actionCategoryMap', 'actionCategories']);
    const monsters = mapFromData(data, ['combatMonsterDetailMap', 'combatMonsterDetailMaps', 'monsterDetailMap', 'monsterDetailMaps', 'monsterMap', 'monsterDetailDict', 'monsters']);
    const actionKeys = Object.keys(actions);
    const itemByName = {};
    if (rt.catalog) {
      for (const hrid in rt.catalog) {
        const it = rt.catalog[hrid];
        if (it && it.name) itemByName[String(it.name).toLowerCase()] = hrid;
      }
    }
    rt.itemByName = itemByName;
    const result = {
      lifeTypes: [],
      lifeActions: [],
      combat: { solo: [], planet: [], dungeon: [] },
      actions: actions,
      monsters: monsters,
      categories: categories,
      types: types
    };
    if (!actionKeys.length) { rt.actionData = result; return; }

    const lifeTypesByKey = {};
    for (const typeHrid in LIFE_TYPE_META) {
      if (!types[typeHrid] && !actionKeys.some(function (h) {
        return (actions[h].type || actions[h].actionTypeHrid) === typeHrid;
      })) continue;
      const meta = LIFE_TYPE_META[typeHrid];
      const t = {
        key: typeHrid,
        typeHrid: typeHrid,
        label: meta.label,
        order: meta.order,
        actionHrid: ''
      };
      lifeTypesByKey[typeHrid] = t;
      result.lifeTypes.push(t);
    }

    for (let i = 0; i < actionKeys.length; i++) {
      const a = actions[actionKeys[i]];
      const typeHrid = a.type || a.actionTypeHrid || '';
      const categoryHrid = a.category || a.actionCategoryHrid || '';
      if (typeHrid === '/action_types/combat') {
        const info = a.combatZoneInfo || {};
        const cat = categories[categoryHrid] || {};
        const catEnglish = cat.name || categoryHrid;
        const catName = officialCategoryName(categoryHrid, catEnglish, cat.nameZh);
        const isDungeon = !!info.isDungeon;
        const isCategoryNamedAction = String(a.name || '').toLowerCase() === String(catEnglish || '').toLowerCase();
        const mode = isDungeon ? 'dungeon' : (isCategoryNamedAction ? 'planet' : 'solo');
        const rawMax = Number(a.maxDifficulty);
        const areaOrder = Number(cat.sortIndex) || 999;
        const actionOrder = Number(a.sortIndex) || 999;
        const maxDifficulty = isFinite(rawMax) && rawMax >= 0 ? rawMax : (isDungeon ? 2 : 5);
        // 各难度对应产出（T0..Tmax）——高难度专属掉落不能出现在低难度里
        const tierOutputs = [];
        for (let t = 0; t <= maxDifficulty; t++) tierOutputs.push(actionOutputs(a, monsters, t));
        const rec = {
          actionHrid: a.hrid,
          name: officialActionName(a.hrid, a.nameZh || combatNameZh(a.name || a.hrid)),
          categoryHrid: categoryHrid,
          categoryName: catName,
          mode: mode,
          isCategoryAction: isCategoryNamedAction,
          maxDifficulty: maxDifficulty,
          maxPartySize: Number(a.maxPartySize) || 0,
          areaOrder: areaOrder,
          actionOrder: actionOrder,
          outputs: tierOutputs[0] || [],
          tierOutputs: tierOutputs
        };
        result.combat[mode].push(rec);
        continue;
      }

      let typeMeta = LIFE_TYPE_META[typeHrid];
      let typeKey = typeHrid;
      if (typeHrid === '/action_types/alchemy') {
        const meta = ALCHEMY_LIFE_META[a.hrid];
        if (!meta) continue;
        typeKey = a.hrid;
        typeMeta = { label: meta.label, order: meta.order };
        if (!lifeTypesByKey[typeKey]) {
          const t = {
            key: typeKey,
            typeHrid: typeHrid,
            label: meta.label,
            order: meta.order,
            actionHrid: a.hrid
          };
          lifeTypesByKey[typeKey] = t;
          result.lifeTypes.push(t);
        }
      } else if (!typeMeta) {
        // 新版可能新增生活动作类型（如特殊类型）：不再丢弃，按动态类型收录
        const typeName = officialActionTypeName(typeHrid) || (types[typeHrid] && (types[typeHrid].nameZh || types[typeHrid].name)) || typeHrid.replace('/action_types/', '');
        if (!typeName) continue;
        typeMeta = { label: typeName, order: 90 + (Number(types[typeHrid] && types[typeHrid].sortIndex) || 0) };
        if (!lifeTypesByKey[typeKey]) {
          const t = {
            key: typeKey,
            typeHrid: typeHrid,
            label: typeName,
            order: typeMeta.order,
            actionHrid: a.hrid
          };
          lifeTypesByKey[typeKey] = t;
          result.lifeTypes.push(t);
        }
      }
      const cat = categories[categoryHrid] || {};
      const outputs = actionOutputs(a, monsters);
      result.lifeActions.push({
        actionHrid: a.hrid,
        typeKey: typeKey,
        typeHrid: typeHrid,
        typeLabel: typeMeta.label,
        typeOrder: typeMeta.order,
        name: actionZhName(a),
        actionName: a.nameZh || a.name || a.hrid,
        nameZh: a.nameZh || '',
        categoryHrid: categoryHrid,
        categoryName: officialCategoryName(categoryHrid, cat.name, cat.nameZh),
        outputs: outputs
      });
    }

    // 星球区域只保留每个星球的总动作，避免同星球小怪重复出现。
    const planetByCategory = {};
    for (let i = 0; i < result.combat.planet.length; i++) {
      const act = result.combat.planet[i];
      const cur = planetByCategory[act.categoryHrid];
      if (!cur ||
          act.isCategoryAction ||
          act.name === act.categoryName ||
          act.maxPartySize > cur.maxPartySize) {
        planetByCategory[act.categoryHrid] = act;
      }
    }
    result.combat.planet = Object.keys(planetByCategory).map(function (k) { return planetByCategory[k]; });

    result.lifeTypes.sort(function (a, b) { return a.order - b.order; });
    result.lifeActions.sort(function (a, b) {
      return (a.typeOrder - b.typeOrder) || a.name.localeCompare(b.name, 'zh');
    });
    result.combat.solo.sort(function (a, b) {
      return (a.areaOrder - b.areaOrder) || (a.actionOrder - b.actionOrder) || a.name.localeCompare(b.name, 'zh');
    });
    result.combat.planet.sort(function (a, b) {
      return (a.areaOrder - b.areaOrder) || (a.actionOrder - b.actionOrder) || a.name.localeCompare(b.name, 'zh');
    });
    result.combat.dungeon.sort(function (a, b) {
      return (a.areaOrder - b.areaOrder) || (a.actionOrder - b.actionOrder) || a.name.localeCompare(b.name, 'zh');
    });
    rt.actionData = result;
  }

  function parseClientData(raw) {
    if (!raw) return null;
    let obj = null;
    try {
      const json = decompressFromUTF16(raw);
      if (json) obj = JSON.parse(json);
    } catch (e) { /* 可能不是压缩数据，走下面的明文兜底 */ }
    if (!obj) {
      try { obj = JSON.parse(raw); } catch (e) { /* ignore */ }
    }
    if (obj && obj.itemDetailMap) return obj;
    console.warn('[攒钱] initClientData 无法解析');
    return null;
  }

  function readClientData() {
    const ls = getPageLS();
    if (!ls) return null;
    const raw = ls.getItem('initClientData');
    if (!raw) return null;
    rt.clientRaw = raw;
    return parseClientData(raw);
  }

  // 游戏在 WS init_client_data 抵达后才把最新 initClientData 写入 localStorage；
  // 定时检查 raw 变化，防止脚本启动过早或 WS 漏包导致目录/动作表停留在旧版本。
  function checkClientDataChanged() {
    const ls = getPageLS();
    if (!ls) return;
    let raw = null;
    try { raw = ls.getItem('initClientData'); } catch (e) { return; }
    if (!raw || raw === rt.clientRaw) return;
    rt.clientRaw = raw;
    const data = parseClientData(raw);
    if (!data || !data.itemDetailMap) return;
    rt.clientData = data;
    rt.catalog = buildCatalog(data.itemDetailMap);
    rt.catalogSource = 'localStorage';
    try { buildActionData(data); } catch (e) { /* ignore */ }
    try { pruneActionOutputs(); } catch (e) { /* ignore */ }
    if (needsNames()) loadNames(false);
    scheduleRender();
  }

  function initCatalog() {
    const cached = readCatalogCache();
    if (cached) { rt.catalog = cached; rt.catalogSource = 'cache'; }
    const data = readClientData();
    const map = data && data.itemDetailMap;
    if (map) {
      rt.clientData = data;
      rt.catalog = buildCatalog(map);
      rt.catalogSource = 'localStorage';
      try { buildActionData(data); } catch (e) { rt.actionData = null; console.warn('[攒钱] 动作数据解析失败', e); }
      try { pruneActionOutputs(); } catch (e) { /* ignore */ }
    } else if (!rt.catalog) {
      rt.catalogSource = 'none';
    }
    if (needsNames()) loadNames(false);
    scheduleRender();
  }

  function readNamesCache() {
    try {
      const c = readStore(NAMES_KEY, null);
      return c && c.data ? c : null;
    } catch (e) { return null; }
  }

  function needsNames() {
    if (!rt.catalog) return false;
    const keys = Object.keys(rt.catalog);
    for (let i = 0; i < keys.length; i++) {
      const it = rt.catalog[keys[i]];
      if (it && it.tradable && !it.nameZh) return true;
    }
    return false;
  }

  async function loadNames(force) {
    if (rt.namesLoading) return;
    const cached = readNamesCache();
    if (cached && cached.data) {
      rt.names = cached.data;
      rt.nameCache = Object.create(null);
      scheduleRender();
      if (!force && Date.now() - cached.ts < NAMES_TTL) return;
    } else if (rt.names && !force) {
      return;
    }

    rt.namesLoading = true;
    rt.namesError = '';
    scheduleRender();
    let lastErr = null;
    for (let u = 0; u < NAMES_URLS.length; u++) {
      try {
        const arr = await gmJson(NAMES_URLS[u]);
        const map = {};
        for (let i = 0; i < arr.length; i++) {
          const it = arr[i];
          if (it && it.hrid && it.nameZh) map[it.hrid] = it.nameZh;
        }
        if (Object.keys(map).length) {
          // 保留已从游戏官方语言资源合并进来的名字（新版本物品名优先）
          rt.names = Object.assign({}, map, rt.names || {});
          rt.nameCache = Object.create(null);
          try { writeStore(NAMES_KEY, { ts: Date.now(), data: rt.names }); } catch (e) { /* 容量 */ }
        }
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
      }
    }
    if (lastErr) {
      rt.namesError = lastErr && lastErr.message ? lastErr.message : String(lastErr);
      console.warn('[攒钱] 中文名加载失败', lastErr);
    }
    rt.namesLoading = false;
    scheduleRender();
  }

  function isTradableHrid(hrid) {
    const it = rt.catalog && rt.catalog[hrid];
    return !it || it.tradable !== false;
  }

  /* ---------------------------- 游戏官方本地化名称 ---------------------------- */
  // 远程名称包（@c3d.gg/mwi-types）更新滞后，新装备/新采集产物/新星球会没有中文名。
  // 这里参照 MWITools，直接从游戏自身的 i18n / webpack chunk 读取官方语言资源。
  function normalizeGameLocale(value) {
    let raw = String(value == null ? '' : value).trim().replace(/_/g, '-');
    if (!raw) return 'en';
    let lower = raw.toLowerCase();
    if (lower === 'zh-tw' || lower === 'zh-hant' || lower.indexOf('zh-hant-') === 0 || lower === 'zh-hk' || lower === 'zh-mo') return 'zh-TW';
    if (lower === 'zh' || lower.indexOf('zh-') === 0) return 'zh';
    let base = lower.split('-')[0];
    return ['en', 'es', 'fr', 'pt', 'ja', 'ko', 'ru'].indexOf(base) !== -1 ? base : 'en';
  }

  function getGameLocale() {
    try {
      const ls = getPageLS();
      return normalizeGameLocale(
        (ls && ls.getItem('i18nextLng')) ||
        (document.documentElement && document.documentElement.lang) ||
        (pageWin.navigator && pageWin.navigator.language)
      );
    } catch (e) { return 'en'; }
  }

  function webpackQueues() {
    const queues = [];
    const targets = [];
    function addTarget(t) { if (t && targets.indexOf(t) === -1) targets.push(t); }
    addTarget(pageWin);
    try { addTarget(window); } catch (e) { /* ignore */ }
    try { addTarget(globalThis); } catch (e) { /* ignore */ }
    for (let t = 0; t < targets.length; t++) {
      try {
        const target = targets[t];
        const names = Object.getOwnPropertyNames(target || {});
        for (let i = 0; i < names.length; i++) {
          if (!/^webpack(?:Jsonp|Chunk)/i.test(names[i])) continue;
          try {
            if (Array.isArray(target[names[i]]) && queues.indexOf(target[names[i]]) === -1) queues.push(target[names[i]]);
          } catch (e) { /* ignore */ }
        }
      } catch (e) { /* ignore */ }
    }
    return queues;
  }

  function webpackChunkEntries() {
    const entries = [];
    const queues = webpackQueues();
    for (let i = 0; i < queues.length; i++) {
      for (let j = 0; j < queues[i].length; j++) {
        const entry = queues[i][j];
        if (entry && entry[1] && typeof entry[1] === 'object') entries.push(entry);
      }
    }
    return entries;
  }

  function localeModuleMap(entries) {
    const result = Object.create(null);
    const re = /["']\.\/([^"'\\]+)\/index\.js["']\s*:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/g;
    for (let i = 0; i < entries.length; i++) {
      const factories = entries[i][1];
      const ids = Object.keys(factories);
      for (let j = 0; j < ids.length; j++) {
        const factory = factories[ids[j]];
        if (typeof factory !== 'function') continue;
        let source = '';
        try { source = Function.prototype.toString.call(factory); } catch (e) { continue; }
        if (source.indexOf('./zh-TW/index.js') === -1) continue;
        let m;
        re.lastIndex = 0;
        while ((m = re.exec(source))) result[normalizeGameLocale(m[1])] = String(m[2]);
      }
    }
    return result;
  }

  function runLocaleFactory(factory) {
    const module = { exports: {} };
    const exports = module.exports;
    const fakeRequire = function () { throw new Error('locale require'); };
    fakeRequire.r = function (target) {
      try {
        Object.defineProperty(target, '__esModule', { value: true });
      } catch (e) { /* ignore */ }
    };
    fakeRequire.d = function (target, nameOrDefinition, getter) {
      const definition = typeof nameOrDefinition === 'object'
        ? nameOrDefinition
        : (function () { const o = {}; o[nameOrDefinition] = getter; return o; })();
      const keys = Object.keys(definition || {});
      for (let i = 0; i < keys.length; i++) {
        const get = definition[keys[i]];
        if (typeof get !== 'function' || Object.prototype.hasOwnProperty.call(target, keys[i])) continue;
        Object.defineProperty(target, keys[i], { enumerable: true, get: get });
      }
    };
    factory.call(exports, module, exports, fakeRequire);
    return (module.exports && module.exports.default) || exports.default || module.exports;
  }

  function validLocaleResources(value) {
    if (!value || typeof value !== 'object') return false;
    function hasMap(v, prefix) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
      const keys = Object.keys(v);
      for (let i = 0; i < keys.length; i++) if (keys[i].indexOf(prefix) === 0) return true;
      return false;
    }
    return hasMap(value.itemNames, '/items/') && hasMap(value.actionNames, '/actions/') &&
      hasMap(value.monsterNames, '/monsters/');
  }

  function i18nFromFiber(element) {
    if (!element) return null;
    let key = null;
    try {
      const keys = Reflect.ownKeys(element);
      for (let i = 0; i < keys.length; i++) {
        if (String(keys[i]).indexOf('__reactFiber$') === 0) { key = keys[i]; break; }
      }
    } catch (e) { return null; }
    if (!key) return null;
    let fiber = element[key];
    for (let depth = 0; fiber && depth < 80; fiber = fiber.return, depth++) {
      const candidates = [
        fiber.memoizedProps && fiber.memoizedProps.i18n,
        fiber.pendingProps && fiber.pendingProps.i18n,
        fiber.stateNode && fiber.stateNode.props && fiber.stateNode.props.i18n,
        fiber.stateNode && fiber.stateNode.i18n
      ];
      for (let i = 0; i < candidates.length; i++) {
        if (candidates[i] && candidates[i].options && candidates[i].options.resources) return candidates[i];
      }
    }
    return null;
  }

  function translationForLocale(i18n, locale) {
    if (!i18n || !i18n.options || !i18n.options.resources) return null;
    const resources = i18n.options.resources;
    const keys = Object.keys(resources);
    for (let i = 0; i < keys.length; i++) {
      if (normalizeGameLocale(keys[i]) !== normalizeGameLocale(locale)) continue;
      const bucket = resources[keys[i]];
      if (bucket && bucket.translation) return bucket.translation;
    }
    return null;
  }

  function extractReactLocaleResources(locale) {
    if (!document || !document.querySelector) return null;
    const candidates = [];
    function add(el) { if (el && candidates.indexOf(el) === -1) candidates.push(el); }
    try {
      add(document.querySelector('#root'));
      add(document.querySelector('[class^="GamePage"]'));
      add(document.body);
    } catch (e) { /* ignore */ }
    let any = false;
    for (let i = 0; i < candidates.length; i++) if (i18nFromFiber(candidates[i])) { any = true; break; }
    if (!any) {
      let inspected = 0;
      try {
        const all = document.querySelectorAll('*');
        for (let i = 0; i < all.length && inspected < 300; i++) {
          const el = all[i];
          let has = false;
          try {
            const keys = Reflect.ownKeys(el);
            for (let j = 0; j < keys.length; j++) {
              if (String(keys[j]).indexOf('__reactFiber$') === 0) { has = true; break; }
            }
          } catch (e) { has = false; }
          if (has) { candidates.push(el); inspected++; }
        }
      } catch (e) { /* ignore */ }
    }
    for (let i = 0; i < candidates.length; i++) {
      const res = translationForLocale(i18nFromFiber(candidates[i]), locale);
      if (validLocaleResources(res)) return res;
    }
    return null;
  }

  function extractWebpackLocaleResources(locale) {
    try {
      const entries = webpackChunkEntries();
      if (!entries.length) return null;
      const expected = localeModuleMap(entries)[normalizeGameLocale(locale)];
      if (!expected) return null;
      for (let i = 0; i < entries.length; i++) {
        const factories = entries[i][1];
        const ids = Object.keys(factories);
        for (let j = 0; j < ids.length; j++) {
          if (ids[j] !== expected) continue;
          const factory = factories[ids[j]];
          if (typeof factory !== 'function') continue;
          try {
            const res = runLocaleFactory(factory);
            if (validLocaleResources(res)) return res;
          } catch (e) { /* try next */ }
        }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function extractLocaleResources(locale) {
    return extractReactLocaleResources(locale) || extractWebpackLocaleResources(locale);
  }

  function applyLocaleNames(res, locale) {
    if (!validLocaleResources(res)) return false;
    rt.localeNames = res;
    rt.localeIsZh = /^zh/i.test(normalizeGameLocale(locale));
    if (res.itemNames) {
      const merged = Object.assign({}, rt.names || {});
      const keys = Object.keys(res.itemNames);
      for (let i = 0; i < keys.length; i++) merged[keys[i]] = res.itemNames[keys[i]];
      rt.names = merged;
      try { writeStore(NAMES_KEY, { ts: Date.now(), data: merged }); } catch (e) { /* ignore */ }
    }
    rt.nameCache = Object.create(null);
    // 名称变化后重建动作数据（动作名 / 星球名 / 采集产物所属分类名等）
    try {
      if (rt.clientData) { buildActionData(rt.clientData); pruneActionOutputs(); }
    } catch (e) { /* ignore */ }
    scheduleRender();
    return true;
  }

  function ensureLocaleNames() {
    if (rt.localeNames) return true;
    if (rt.localeLoading) return false;
    rt.localeLoading = true;
    try {
      const locales = [];
      function add(l) { l = normalizeGameLocale(l); if (l && locales.indexOf(l) === -1) locales.push(l); }
      add('zh');
      add('zh-TW');
      add(getGameLocale());
      for (let i = 0; i < locales.length; i++) {
        const res = extractLocaleResources(locales[i]);
        if (res && applyLocaleNames(res, locales[i])) return true;
      }
    } catch (e) {
      console.warn('[攒钱] 读取游戏官方名称失败', e);
    } finally {
      rt.localeLoading = false;
    }
    return false;
  }

  function startLocaleRetry() {
    if (rt.localeNames || rt.localeTimer) return;
    let tries = 0;
    if (ensureLocaleNames()) return;
    rt.localeTimer = setInterval(function () {
      tries++;
      if (rt.localeNames || tries > 60) {
        clearInterval(rt.localeTimer);
        rt.localeTimer = null;
        return;
      }
      if (ensureLocaleNames()) {
        clearInterval(rt.localeTimer);
        rt.localeTimer = null;
      }
    }, 1000);
  }

  function pruneActionOutputs() {
    if (!rt.catalog) return;
    let changed = false;
    const keep = [];
    for (let i = 0; i < state.actions.length; i++) {
      const a = state.actions[i];
      // 战斗动作：按当前 tierOutputs 重新同步产出（旧版本产出含高难度专属掉落）
      if (a.kind === 'combat' && rt.actionData && rt.actionData.combat) {
        const modes = rt.actionData.combat;
        const mode = a.mode || 'solo';
        const rec = (modes[mode] || []).find(function (x) { return x.actionHrid === a.actionHrid; });
        const t = Math.max(0, Number(a.tier) || 0);
        if (rec && rec.tierOutputs && rec.tierOutputs[t]) {
          const fresh = rec.tierOutputs[t].filter(isTradableHrid);
          if (JSON.stringify(fresh) !== JSON.stringify(a.outputs || [])) {
            a.outputs = fresh;
            changed = true;
          }
        }
      }
      const raw = a.outputs && a.outputs.length
        ? a.outputs
        : state.swaps.filter(function (s) { return (s.actionIds || []).indexOf(a.id) !== -1; })
            .map(function (s) { return s.hrid; });
      const outs = raw.filter(isTradableHrid);
      if (outs.length !== (a.outputs || []).length) { a.outputs = outs; changed = true; }
      if (!outs.length) { changed = true; continue; }
      keep.push(a);
    }
    const ids = {};
    for (let i = 0; i < keep.length; i++) ids[keep[i].id] = true;
    const swaps = [];
    for (let i = 0; i < state.swaps.length; i++) {
      const s = state.swaps[i];
      if (!s.actionIds || !s.actionIds.length) { swaps.push(s); continue; }
      s.actionIds = s.actionIds.filter(function (id) { return ids[id]; });
      if (!isTradableHrid(s.hrid)) {
        changed = true;
        if (s.manual) { s.actionIds = []; swaps.push(s); }
        continue;
      }
      if (!s.actionIds.length && !s.manual) { changed = true; continue; }
      swaps.push(s);
    }
    state.actions = keep;
    state.swaps = swaps;
    if (changed) saveState();
  }

  function isLabyrinth(hrid, category) {
    if (category === '/item_categories/labyrinth') return true;
    return /^\/items\/(labyrinth_|seal_of_|purdoras_box_|(artificer|chance|culinary|gatherer)_cape|path(breaker|finder|seeker)_(boots|lodestone)|(basic|advanced|expert)_(torch|shroud|beacon|food_crate|tea_crate|coffee_crate))/.test(hrid);
  }

  function searchCatalog(q, limit) {
    limit = limit || 40;
    if (!rt.catalog) return [];
    const s = String(q || '').trim().toLowerCase();
    const rows = [];
    for (const hrid in rt.catalog) {
      const it = rt.catalog[hrid];
      if (hrid === '/items/coin') continue;
      const lab = isLabyrinth(hrid, it.category);
      const zh = zhName(hrid);
      const en = it.name || '';
      const extra = [];
      if (/_cape(_refined)?$/.test(hrid)) extra.push('披风', '斗篷');
      if (/lodestone$/.test(hrid)) extra.push('磁石', '路标');
      const hay = (zh + ' ' + en + ' ' + hrid + (lab ? ' 迷宫 迷宮 labyrinth' : '') + ' ' + extra.join(' ')).toLowerCase();
      if (s && hay.indexOf(s) === -1) continue;
      if (!it.tradable && !(lab && s)) continue;
      rows.push({
        hrid: hrid,
        name: en,
        nameZh: zh,
        maxEnh: it.maxEnh,
        tradable: it.tradable,
        lab: lab
      });
    }
    rows.sort(function (a, b) {
      return (a.nameZh || a.name).localeCompare(b.nameZh || b.name, 'zh');
    });
    return rows.slice(0, limit);
  }

  /* ---------------------------- 库存 ---------------------------- */

  function asArray(raw) {
    if (!raw) return null;
    if (Array.isArray(raw)) return raw;
    if (typeof raw.values === 'function') return Array.from(raw.values());
    if (typeof raw === 'object') return Object.values(raw);
    return null;
  }

  function asLiveNumber(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = Number(v);
      if (isFinite(n)) return n;
    }
    if (v && typeof v === 'object') {
      const n = v.amount != null ? v.amount : v.value;
      if (typeof n === 'number' && isFinite(n)) return n;
    }
    return null;
  }

  function isItemStack(it) {
    if (!it || typeof it !== 'object') return false;
    const hrid = it.itemHrid || it.hrid;
    if (!hrid || hrid.indexOf('/items/') !== 0) return false;
    const q = Number(it.count != null ? it.count : it.quantity);
    return isFinite(q) && q > 0;
  }

  function stackLoc(it, key) {
    const raw = it.itemLocationHrid || it.locationHrid || it.itemLocation || it.location;
    if (raw) return raw;
    if (/listing|market/i.test(key) && !/order/i.test(key)) return MARKET_LOC;
    if (/equipment|equip|tool|head|body|legs|feet|hands|neck|ring|earrings|back|trinket|pouch|charm/i.test(key)) return EQUIP_LOC;
    if (/characterItems|inventory/i.test(key)) return INV_LOC;
    return null;
  }

  let pushSeq = 0;
  function pushStateItem(out, seen, it, key) {
    if (!isItemStack(it)) return;
    const loc = stackLoc(it, key);
    if (!loc) return;
    const hrid = it.itemHrid || it.hrid;
    // 同一物品可以有多条挂单，必须用唯一 key，不能用「物品+数量」去重
    const uid = it.hash || it.id || ((it.itemHrid || it.hrid) + '#' + (pushSeq++));
    if (seen[uid]) return;
    seen[uid] = true;
    if (it.itemLocationHrid || it.locationHrid || it.itemLocation || it.location) {
      out.push(it);
    } else {
      const copy = Object.assign({}, it);
      copy.itemLocationHrid = loc;
      out.push(copy);
    }
  }

  function mapEntries(raw) {
    const out = [];
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.forEach === 'function' && typeof raw.entries === 'function') {
      raw.forEach(function (v, k) { out.push([k, v]); });
      return out;
    }
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) out.push([keys[i], raw[keys[i]]]);
    return out;
  }

  function readMyMarketListings(st) {
    if (!st) return [];
    const raw = st.myMarketListingMap || st.myMarketListings;
    if (!raw) return [];
    const out = [];
    const seen = {};

    const QTY_FIELDS = ['orderQuantity', 'remainingOrderQuantity', 'quantity', 'count', 'amount',
      'remainingQuantity', 'remaining', 'qty', 'stackSize', 'stackCount', 'totalQuantity',
      'itemCount', 'itemQuantity', 'numItems', 'units', 'unitCount', 'listingQuantity', 'size'];

    function maxQty(obj) {
      let max = null;
      function take(src) {
        if (!src || typeof src !== 'object') return;
        for (let i = 0; i < QTY_FIELDS.length; i++) {
          const n = Number(src[QTY_FIELDS[i]]);
          if (isFinite(n) && n >= 0 && (max == null || n > max)) max = n;
        }
      }
      take(obj);
      take(obj.item);
      take(obj.listing);
      return max;
    }

    function firstNumber() {
      for (let i = 0; i < arguments.length; i++) {
        const n = Number(arguments[i]);
        if (isFinite(n)) return n;
      }
      return null;
    }

    function walk(obj, depth) {
      if (!obj || typeof obj !== 'object' || depth < 0) return;
      // Map（myMarketListingMap 就是 Map<id, listing>）与数组都需要逐项展开
      if (Array.isArray(obj) || typeof obj.forEach === 'function') {
        const entries = Array.isArray(obj) ? obj.map(function (v, i) { return [i, v]; }) : mapEntries(obj);
        for (let i = 0; i < entries.length; i++) walk(entries[i][1], depth - 1);
        return;
      }
      const hrid = obj.itemHrid || (obj.item && (obj.item.itemHrid || obj.item.hrid)) || obj.hrid;
      if (hrid && hrid.indexOf('/items/') === 0) {
        const orderRaw = firstNumber(obj.orderQuantity, obj.remainingOrderQuantity);
        const filled = firstNumber(obj.filledQuantity, obj.quantityFilled, obj.filled);
        let qty;
        if (orderRaw != null) {
          // 游戏挂单：可用数量 = 下单数量 - 已成交数量
          qty = orderRaw - (filled || 0);
        } else {
          qty = maxQty(obj);
          if (qty == null) qty = 1;
          if (filled != null && filled > 0 && qty > filled) qty -= filled;
        }
        if (!(qty > 0)) return;
        const enh = Number(obj.enhancementLevel || obj.enhancement || 0) || 0;
        const id = obj.id || obj.hash || (hrid + '|' + enh + '|' + qty + '|' + (obj.price || '') + '|' + out.length);
        if (seen[id]) return;
        seen[id] = true;
        out.push({
          id: id,
          hash: 'mk::' + id,
          itemHrid: hrid,
          count: qty,
          enhancementLevel: enh,
          itemLocationHrid: MARKET_LOC
        });
        return;
      }
      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i++) {
        if (/order/i.test(keys[i])) continue;
        walk(obj[keys[i]], depth - 1);
      }
    }

    walk(raw, 3);
    return out;
  }

  function readStateItems(st) {
    const out = [];
    const seen = {};
    const seenObjs = new WeakSet();
    const skipKey = /Detail|Dict|Table|Translations|Requirement|Experience|Category|Type|Config|gameConn|disconnect|captcha|reconnect|isLoading|versionTimestamp/i;
    const keys = Object.keys(st);

    // 库存/装备是 Map<hash, item>，Map 的值不带 key 信息，需要从 hash 还原位置：
    // key 形如 `${characterId}::${itemLocationHrid}::${itemHrid}::${enhancementLevel}`
    function pushFromMap(mapObj, key) {
      const entries = [];
      if (typeof mapObj.forEach === 'function' && typeof mapObj.entries === 'function') {
        mapObj.forEach(function (v, k) { entries.push([k, v]); });
      } else {
        const ks = Object.keys(mapObj);
        for (let i = 0; i < ks.length; i++) entries.push([ks[i], mapObj[ks[i]]]);
      }
      for (let i = 0; i < entries.length; i++) {
        const k = String(entries[i][0]);
        const v = entries[i][1];
        if (!v || typeof v !== 'object') continue;
        const parts = k.split('::');
        let hrid = v.itemHrid || v.hrid;
        let loc = v.itemLocationHrid || v.locationHrid || v.itemLocation || v.location;
        let enh = v.enhancementLevel;
        if (parts.length >= 4) {
          if (!loc) loc = parts[1];
          if (!hrid) hrid = parts[2];
          if (enh == null) enh = Number(parts[3]);
        }
        if (!hrid || hrid.indexOf('/items/') !== 0) continue;
        // 方案A：市场挂单只由 myMarketListingMap 提供，避免同一物品在
        // characterItemMap（market 位置）与 myMarketListingMap 两处各统计一次。
        // 注意：只在位置确实来自 key 或字段时跳过，不能误伤正常库存。
        if (parts.length >= 4 && String(parts[1] || '').indexOf('/item_locations/market') === 0) continue;
        const q = Number(v.count != null ? v.count : v.quantity);
        if (!isFinite(q) || q <= 0) continue;
        const copy = Object.assign({}, v);
        copy.itemHrid = hrid;
        if (!copy.enhancementLevel) copy.enhancementLevel = Number(enh) || 0;
        if (!copy.itemLocationHrid) copy.itemLocationHrid = loc || renderLocForKey(key);
        pushStateItem(out, seen, copy, key);
      }
    }

    function renderLocForKey(key) {
      if (/characterItemMap|characterItems/i.test(key)) return INV_LOC;
      if (/ByLocation/i.test(key)) return EQUIP_LOC;
      return null;
    }

    function collectNested(obj, key, depth) {
      if (!obj || typeof obj !== 'object' || depth < 0 || seenObjs.has(obj)) return;
      seenObjs.add(obj);
      if (isItemStack(obj)) {
        // 方案A：market 位置的条目由 myMarketListingMap 统一提供，这里跳过。
        // 只按对象自身的明确位置字段判断，不影响没有位置字段的库存条目。
        const rawLoc = obj.itemLocationHrid || obj.locationHrid || obj.itemLocation || obj.location;
        if (rawLoc && String(rawLoc).indexOf('/item_locations/market') === 0) return;
        pushStateItem(out, seen, obj, key);
        return;
      }
      if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) collectNested(obj[i], key, depth - 1);
        return;
      }
      if (typeof obj.forEach === 'function' && typeof obj.entries === 'function') {
        pushFromMap(obj, key);
        return;
      }
      if (typeof obj.values === 'function') {
        const vals = asArray(obj) || [];
        for (let i = 0; i < vals.length; i++) collectNested(vals[i], key, depth - 1);
        return;
      }
      const subKeys = Object.keys(obj);
      for (let i = 0; i < subKeys.length; i++) {
        const sub = subKeys[i];
        if (skipKey.test(sub)) continue;
        if (/order/i.test(key + '.' + sub)) continue;
        collectNested(obj[sub], key + '.' + sub, depth - 1);
      }
    }

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (skipKey.test(key)) continue;
      // myMarketListingMap 单独处理（按挂单语义解析数量），避免被当成普通物品重复计入
      if (/myMarketListing/i.test(key)) continue;
      const raw = st[key];
      if (!raw || typeof raw !== 'object') continue;
      if (typeof raw.forEach === 'function' && typeof raw.entries === 'function') {
        pushFromMap(raw, key);
        // Map 已被完整展开，登记以跳过递归重复；数组/普通对象不登记，
        // 让 collectNested 仍能深入（state 结构可能比顶层更深）。
        seenObjs.add(raw);
        continue;
      }
      let arr = null;
      if (Array.isArray(raw) || typeof raw.values === 'function') arr = asArray(raw);
      else arr = null;   // 普通对象交给 collectNested 递归
      if (arr) {
        for (let j = 0; j < arr.length; j++) {
          const v = arr[j];
          if (v && typeof v === 'object') seenObjs.add(v);
          pushStateItem(out, seen, v, key);
        }
      }
    }
    collectNested(st, '', 5);
    // 方案A：市场挂单以 state.myMarketListingMap 为唯一权威来源。
    // 不再用 rt.listingsWs 往回补——旧挂单已被成交/下架却会被重新补回，
    // 导致「买到了仍按原挂单数量统计」。
    const listings = readMyMarketListings(st);
    for (let i = 0; i < listings.length; i++) {
      const l = listings[i];
      if (!l || !l.itemHrid) continue;
      const hrid = l.itemHrid;
      const enh = Number(l.enhancementLevel) || 0;
      const dedupe = 'mk|' + hrid + '|' + enh + '|' + l.count + '|' + (l.id || '');
      if (seen[dedupe]) continue;
      seen[dedupe] = true;
      out.push({
        id: l.id || dedupe,
        hash: 'mk::' + dedupe,
        itemHrid: hrid,
        count: Number(l.count) || 0,
        enhancementLevel: enh,
        itemLocationHrid: MARKET_LOC
      });
    }
    return out;
  }

  function applyInventorySnapshot(rawItems) {
    const list = [];
    for (let i = 0; i < (rawItems || []).length; i++) {
      const it = rawItems[i];
      if (!it || typeof it !== 'object') continue;
      const hrid = it.itemHrid || it.hrid;
      if (!hrid || hrid.indexOf('/items/') !== 0) continue;
      const qty = Number(it.count != null ? it.count : it.quantity);
      if (!(qty > 0)) continue;
      list.push({
        hrid: hrid,
        enh: Number(it.enhancementLevel || it.enhancement || 0) || 0,
        qty: qty,
        loc: itemLoc(it)
      });
    }
    if (!list.length) return false;
    // 注意：setInventory() 接收的是游戏原始条目（itemHrid / count / enhancementLevel），
    // 这里已经筛选过一遍，不能把归一化后的 { hrid, qty } 再传回去（否则数量会读成 NaN 被全部丢弃）。
    setInventory(rawItems);
    return true;
  }

  /**
   * 读取实时库存与挂单。
   * 优先用 WebSocket 快照 rt.inventoryWs / rt.listingsWs（init_character_data 全量 +
   * items_updated / action_completed 增量，拿到新版本物品最可靠）；
   * 只有 WS 数据尚未到达时，才回退读游戏 state。
   */
  function readLiveItems() {
    // WS 快照是最新且最完整的物品来源（init_character_data 为全量，
    // 后续 items_updated / action_completed 持续增量）。优先使用它，
    // 避免某些页面上存在的旧 state 把新版本物品挡在库存之外。
    const ws = wsItemsFallback();
    if (ws && ws.length && rt.inventoryWs && rt.inventoryWs.length) return ws;

    const states = [
      pageWin.mwi && pageWin.mwi.game && pageWin.mwi.game.state,
      pageWin.game && pageWin.game.state,
      pageWin.__game && pageWin.__game.state
    ];
    let best = null;
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (!st) continue;
      const items = readStateItems(st);
      if (!items.length) continue;
      // 选包含市场挂单最多的结果；同等条件下取第一个（state 列表已按可信度排序）
      const marketCount = items.filter(function (x) {
        return (x.itemLocationHrid || '').indexOf('/item_locations/market') === 0;
      }).length;
      if (!best || marketCount > best.marketCount) best = { items: items, marketCount: marketCount };
      if (marketCount > 0) break;
    }
    if (best && best.items.length) {
      rt.inventorySource = 'state';
      return best.items;
    }
    // 只有挂单、没有库存条目的极端情况
    return ws && ws.length ? ws : null;
  }

  // 把 rt.inventoryWs / rt.listingsWs 组装成统一的物品列表
  function wsItemsFallback() {
    const inv = rt.inventoryWs || [];
    const lst = rt.listingsWs || [];
    if (!inv.length && !lst.length) return null;
    const out = [];
    for (let i = 0; i < inv.length; i++) {
      const s = inv[i];
      if (!s || !s.itemHrid) continue;
      const q = Number(s.count != null ? s.count : s.quantity);
      if (!(q > 0)) continue;
      // 挂单位置的库存条目跳过，统一由 lst 提供，避免重复
      const loc = itemLoc(s);
      if (String(loc).indexOf('/item_locations/market') === 0) continue;
      out.push({
        itemHrid: s.itemHrid,
        count: q,
        enhancementLevel: Number(s.enhancementLevel || 0) || 0,
        itemLocationHrid: loc,
        characterID: s.characterID != null ? s.characterID : rt.characterID
      });
    }
    for (let i = 0; i < lst.length; i++) {
      const w = lst[i];
      if (!w || !w.itemHrid) continue;
      // 只有卖单（isSell !== false）才代表「我拥有的物品在市场上待售」；
      // 收购单（isSell === false）是我在花钱买东西，不算资产。
      if (w.isSell === false) continue;
      if (!isListingActive(w)) continue;
      const q = Number(w.orderQuantity) - Number(w.filledQuantity || 0);
      if (!(q > 0)) continue;
      out.push({
        itemHrid: w.itemHrid,
        count: q,
        enhancementLevel: Number(w.enhancementLevel || 0) || 0,
        itemLocationHrid: MARKET_LOC,
        listingId: w.id,
        characterID: w.characterID != null ? w.characterID : rt.characterID
      });
    }
    if (!out.length) return null;
    rt.inventorySource = 'ws';
    return out;
  }

  function findGoldDeep(root) {
    const seen = new WeakSet();
    function walk(obj, depth) {
      if (!obj || typeof obj !== 'object' || depth < 0 || seen.has(obj)) return null;
      seen.add(obj);
      if (typeof obj.values === 'function') {
        const vals = Array.from(obj.values());
        for (let i = 0; i < vals.length; i++) {
          const v = vals[i];
          if (v && typeof v === 'object') {
            const n = walk(v, depth - 1);
            if (n != null) return n;
          }
        }
        return null;
      }
      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i++) {
        if (/^(coins?|characterCoins|money|currency|gold)$/i.test(keys[i])) {
          const n = asLiveNumber(obj[keys[i]]);
          if (n != null) return n;
        }
      }
      for (let i = 0; i < keys.length; i++) {
        const v = obj[keys[i]];
        if (v && typeof v === 'object') {
          const n = walk(v, depth - 1);
          if (n != null) return n;
        }
      }
      return null;
    }
    return walk(root, 3);
  }

  function collectCharacterObjects(st) {
    const out = [];
    function addRaw(raw, mapLike) {
      if (!raw || typeof raw !== 'object') return;
      if (typeof raw.values === 'function') {
        const vals = Array.from(raw.values());
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] && typeof vals[i] === 'object') out.push(vals[i]);
        }
        return;
      }
      if (Array.isArray(raw)) {
        for (let i = 0; i < raw.length; i++) {
          if (raw[i] && typeof raw[i] === 'object') out.push(raw[i]);
        }
        return;
      }
      if (mapLike) {
        const vals = Object.values(raw);
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] && typeof vals[i] === 'object') out.push(vals[i]);
        }
        return;
      }
      out.push(raw);
    }
    addRaw(st.character, false);
    addRaw(st.characterData, false);
    addRaw(st.characterInfo, false);
    addRaw(st.characters, true);
    addRaw(st.characterMap, true);
    addRaw(st.characterById, true);
    return out;
  }

  function itemLoc(it) {
    return it.itemLocationHrid || it.locationHrid || it.itemLocation || it.location || INV_LOC;
  }

  function isEquipLoc(loc) {
    if (!loc) return false;
    if (loc === INV_LOC) return false;
    if (loc.indexOf('/item_locations/market') === 0) return false;
    if (loc.indexOf('/item_locations/house') === 0) return false;
    if (loc.indexOf('/item_locations/skills') === 0) return false;
    return loc.indexOf('/item_locations/') === 0;
  }

  function isSwapLoc(loc) {
    if (!loc) return false;
    return loc === INV_LOC || loc.indexOf('/item_locations/market') === 0 || isEquipLoc(loc);
  }

  function locLabel(loc) {
    if (!loc || loc === INV_LOC) return '库存';
    if (loc.indexOf('/item_locations/market') === 0) return '市场';
    if (isEquipLoc(loc)) return '装备';
    return '其他';
  }

  function locRank(loc) {
    if (!loc || loc === INV_LOC) return 0;
    if (isEquipLoc(loc)) return 1;
    if (loc.indexOf('/item_locations/market') === 0) return 2;
    return 3;
  }

  function addGoldCandidate(list, value, source, priority) {
    const n = asLiveNumber(value);
    if (n == null) return;
    for (let i = 0; i < list.length; i++) {
      if (list[i].source === source && list[i].value === n) return;
    }
    list.push({ value: n, source: source, priority: priority });
  }

  function readLiveGoldCandidates() {
    const list = [];
    const states = [
      pageWin.mwi && pageWin.mwi.game && pageWin.mwi.game.state,
      pageWin.game && pageWin.game.state,
      pageWin.__game && pageWin.__game.state
    ];
    const fields = ['characterItems', 'characterItemMap', 'characterItemsMap', 'items', 'inventory'];
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (!st) continue;

      for (let j = 0; j < fields.length; j++) {
        const arr = asArray(st[fields[j]]);
        if (!arr) continue;
        let sum = 0;
        let found = false;
        for (let k = 0; k < arr.length; k++) {
          const it = arr[k];
          if (!it) continue;
          const hrid = it.itemHrid || it.hrid;
          if (hrid !== '/items/coin') continue;
          if (itemLoc(it) !== INV_LOC) continue;
          const q = Number(it.count != null ? it.count : it.quantity);
          if (!isFinite(q)) continue;
          sum += q;
          found = true;
        }
        if (found) addGoldCandidate(list, sum, '库存金币', 2);
      }

      const chars = collectCharacterObjects(st);
      for (let j = 0; j < chars.length; j++) {
        const c = chars[j];
        addGoldCandidate(list, c.coins, '角色 coins', 0);
        addGoldCandidate(list, c.characterCoins, '角色 characterCoins', 0);
        const directCoins = asLiveNumber(c.coins) != null || asLiveNumber(c.characterCoins) != null;
        if (!directCoins) {
          const deep = findGoldDeep(c);
          if (deep != null) addGoldCandidate(list, deep, '角色嵌套金币', 4);
        }
      }

      for (let j = 0; j < chars.length; j++) {
        const c = chars[j];
        addGoldCandidate(list, c.gold, '角色 gold', 3);
        addGoldCandidate(list, c.money, '角色 money', 3);
        addGoldCandidate(list, c.coin, '角色 coin', 3);
      }

      addGoldCandidate(list, st.coins, '顶层 coins', 5);
      addGoldCandidate(list, st.characterCoins, '顶层 characterCoins', 5);
      addGoldCandidate(list, st.money, '顶层 money', 5);
      addGoldCandidate(list, st.currency, '顶层 currency', 5);
      addGoldCandidate(list, st.gold, '顶层 gold', 5);

      const deepState = findGoldDeep(st);
      if (deepState != null) addGoldCandidate(list, deepState, '状态嵌套金币', 6);
    }
    return list;
  }

  function chooseLiveGold(candidates, oldGold) {
    if (!candidates.length) return null;
    const byValue = {};
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!byValue[c.value] || c.priority < byValue[c.value].priority) {
        byValue[c.value] = c;
      }
    }
    const unique = Object.keys(byValue).map(function (k) { return byValue[k]; });
    unique.sort(function (a, b) { return a.priority - b.priority; });
    const topPriority = unique[0].priority;
    const top = unique.filter(function (c) { return c.priority === topPriority; });
    if (top.length === 1) return top[0];
    const changed = top.filter(function (c) { return c.value !== oldGold; });
    return changed.length ? changed[0] : top[0];
  }

  function readLiveGold() {
    const picked = chooseLiveGold(readLiveGoldCandidates(), rt.gold || 0);
    return picked ? picked.value : null;
  }

  function sumCoin(items) {
    let sum = 0;
    let found = false;
    for (let i = 0; i < (items || []).length; i++) {
      const it = items[i];
      if (!it) continue;
      const hrid = it.itemHrid || it.hrid;
      if (hrid !== '/items/coin') continue;
      if (itemLoc(it) !== INV_LOC) continue;
      const q = Number(it.count != null ? it.count : it.quantity);
      if (!isFinite(q)) continue;
      sum += q;
      found = true;
    }
    return found ? sum : null;
  }

  let noticeTimer = null;
  function showNotice(msg) {
    rt.notice = msg;
    scheduleRender();
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () {
      rt.notice = '';
      scheduleRender();
    }, 3000);
  }

  function refreshInventory(silent) {
    if (rt.inventoryLoading) return;
    rt.inventoryLoading = true;
    scheduleRender();
    setTimeout(function () {
      try {
        const live = readLiveItems();
        // 方案A：读不到实时库存时保持上一次数据并标记过期，
        // 绝不用旧快照覆盖（否则旧库存 + 新挂单会被重复计算）。
        if (!live || !live.length) {
          rt.inventoryStale = true;
          rt.inventoryStaleAt = Date.now();
          if (!silent) showNotice('未读取到实时库存，已保留上次数据（可能过期）');
          return;
        }
        rt.inventoryStale = false;
        rt.inventoryStaleAt = 0;
        setInventory(live);

        // 金币优先取库存里的 /items/coin 条目（与 mwitools 一致），
        // 读不到时才退回多源探测。
        const coinFromItems = goldFromItems(live);
        let goldNote = '';
        if (coinFromItems != null) {
          const oldGold = rt.gold || 0;
          setGold(coinFromItems, '/items/coin 库存条目');
          goldNote = coinFromItems !== oldGold ? '，金币已更新' : '';
        } else {
          const candidates = readLiveGoldCandidates();
          const oldGold = rt.gold || 0;
          const picked = chooseLiveGold(candidates, oldGold);
          if (picked) {
            setGold(picked.value, '兜底探测');
            goldNote = picked.value !== oldGold ? '，金币已更新' : '';
          } else {
            goldNote = '，金币未读取到，保留原值';
          }
        }
        if (!silent) showNotice('库存已刷新（实时）' + goldNote);
      } catch (e) {
        if (!silent) showNotice('刷新库存失败：' + (e && e.message ? e.message : e));
      } finally {
        rt.inventoryLoading = false;
        scheduleRender();
      }
    }, 0);
  }

  function scheduleInventoryRefresh() {
    if (inventoryRefreshTimer) clearTimeout(inventoryRefreshTimer);
    inventoryRefreshTimer = setTimeout(function () {
      inventoryRefreshTimer = null;
      refreshInventory(true);
    }, 180);
  }

  function onCharacterSwitch() {
    // 换角色后旧的 WS 库存/挂单不能继续使用，否则新角色会混入旧角色的物品
    rt.inventoryWs = [];
    rt.listingsWs = [];
    rt.inventory = [];
    rt.invIndex = null;
    rt.inventoryAt = 0;
    rt.inventoryStale = false;
    rt.inventoryStaleAt = 0;
    hideOwnTab();
    rt.priceEdit = null;
    rt.enhEdit = null;
    if (rt.tab && rt.tab.parentElement) rt.tab.parentElement.removeChild(rt.tab);
    rt.tab = null;
    rt.tablist = null;
    rt.panelId = null;
    rt.tabStyle = null;
    setTimeout(ensureUI, 100);
  }

  function syncAllSwaps() {
    if (!state.swaps || !state.swaps.length) return;
    const keyOf = function (s) { return s.hrid + '|' + s.enh + '|' + (s.loc || INV_LOC); };
    const allKeys = {};
    for (let i = 0; i < state.swaps.length; i++) {
      const s = state.swaps[i];
      if (s.all) allKeys[keyOf(s)] = true;
    }
    if (!Object.keys(allKeys).length) return;

    let changed = false;
    const filtered = state.swaps.filter(function (s) {
      return s.all || !allKeys[keyOf(s)];
    });
    if (filtered.length !== state.swaps.length) {
      state.swaps = filtered;
      changed = true;
    }

    const seen = {};
    for (let i = state.swaps.length - 1; i >= 0; i--) {
      const s = state.swaps[i];
      if (!s.all) continue;
      const key = keyOf(s);
      if (seen[key]) {
        const kept = seen[key];
        const ids = kept.actionIds || [];
        const more = s.actionIds || [];
        for (let j = 0; j < more.length; j++) if (ids.indexOf(more[j]) === -1) ids.push(more[j]);
        kept.actionIds = ids;
        kept.manual = !!kept.manual || !!s.manual;
        if (kept.customPrice == null && s.customPrice != null) kept.customPrice = s.customPrice;
        state.swaps.splice(i, 1);
        changed = true;
        continue;
      }
      seen[key] = s;
      const qty = allQty(s.hrid, s.enh, s.loc || INV_LOC);
      if (s.qty !== qty) {
        s.qty = qty;
        changed = true;
      }
    }

    if (changed) saveState();
  }

  function setInventory(items) {
    // 方案A：不再保留 inventoryRaw 作为可回退快照，避免旧库存被当成实时数据
    let cid = null;
    for (let i = 0; i < (items || []).length; i++) {
      if (items[i] && items[i].characterID != null) { cid = items[i].characterID; break; }
    }
    if (cid != null && rt.characterID != null && String(cid) !== String(rt.characterID)) {
      onCharacterSwitch();
    }
    if (cid != null) rt.characterID = cid;
    const list = [];
    for (let i = 0; i < (items || []).length; i++) {
      const it = items[i];
      const hrid = it.itemHrid || it.hrid;
      if (!hrid) continue;
      const qty = Number(it.count != null ? it.count : it.quantity);
      if (!(qty > 0)) continue;
      list.push({
        hrid: hrid,
        enh: Number(it.enhancementLevel || it.enhancement || 0) || 0,
        qty: qty,
        loc: itemLoc(it)
      });
    }
    rt.inventory = list;
    rt.invIndex = null;
    rt.loadedOnce = true;
    // 金币不在这里写：由 refreshInventory() 通过 goldFromItems()/setGold() 统一决策，
    // 避免多处写 rt.gold 互相覆盖。
    rt.inventoryAt = Date.now();
    syncAllSwaps();
    scheduleRender();
    // 搜索框正在输入时会推迟整页重绘，但下拉结果可以直接用最新库存刷新，
    // 这样刚获得的新物品无需等失焦/重新输入就能立刻出现在结果里。
    try {
      const active = document.activeElement;
      const role = active && active.dataset ? active.dataset.role : '';
      if (role === 'swap-search' && rt.draft && rt.draft.swap && rt.draft.swap.q) {
        renderResultsOnly('swap');
      } else if (role === 'wish-search' && rt.draft && rt.draft.wish && rt.draft.wish.q) {
        renderResultsOnly('wish');
      }
    } catch (e) { /* ignore */ }
  }

  /**
   * 写入金币。唯一的 rt.gold 写入点，便于追踪来源。
   * 返回是否发生变化。
   */
  function setGold(value, source) {
    const n = Number(value);
    if (!isFinite(n) || n < 0) return false;
    const changed = rt.gold !== n;
    rt.gold = n;
    rt.goldSource = source || '';
    return changed;
  }

  function invIndex() {
    if (rt.invIndex) return rt.invIndex;
    const map = Object.create(null);
    for (let i = 0; i < rt.inventory.length; i++) {
      const it = rt.inventory[i];
      const k = it.hrid + '|' + it.enh + '|' + it.loc;
      map[k] = (map[k] || 0) + it.qty;
    }
    rt.invIndex = map;
    return map;
  }

  function locQty(hrid, enh, loc) {
    loc = loc || INV_LOC;
    const k = hrid + '|' + enh + '|' + loc;
    const map = invIndex();
    return map[k] || 0;
  }

  function marketQty(hrid, enh) {
    return locQty(hrid, enh, MARKET_LOC);
  }

  function allQty(hrid, enh, loc) {
    loc = loc || INV_LOC;
    if (loc === INV_LOC || loc.indexOf('/item_locations/market') === 0) {
      return locQty(hrid, enh, INV_LOC) + marketQty(hrid, enh);
    }
    return locQty(hrid, enh, loc);
  }

  function invQty(hrid, enh) {
    return locQty(hrid, enh, INV_LOC);
  }

  function swapAssigned(hrid, enh, loc) {
    let n = 0;
    for (let i = 0; i < state.swaps.length; i++) {
      const s = state.swaps[i];
      if (hrid && s.hrid !== hrid) continue;
      if (enh != null && s.enh !== enh) continue;
      if (loc && (s.loc || INV_LOC) !== loc) continue;
      n += s.qty;
    }
    return n;
  }

  function swapEntries() {
    const map = new Map();
    for (let i = 0; i < rt.inventory.length; i++) {
      const it = rt.inventory[i];
      if (it.hrid === '/items/coin' || !isSwapLoc(it.loc)) continue;
      const k = it.hrid + '|' + it.enh + '|' + it.loc;
      let e = map.get(k);
      if (!e) {
        e = { hrid: it.hrid, enh: it.enh, loc: it.loc, qty: 0 };
        map.set(k, e);
      }
      e.qty += it.qty;
    }
    return Array.from(map.values());
  }

  /* ---------------------------- 市场 ---------------------------- */

  function readMarketCache() {
    try {
      const c = readStore(MARKET_KEY, null);
      return c && c.data ? c : null;
    } catch (e) { return null; }
  }

  async function loadMarket(force) {
    const cached = readMarketCache();
    if (!force && cached && Date.now() - cached.ts < MARKET_TTL) return cached.data;

    const res = await pageFetch(MARKET_URL + '?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    const raw = json.marketData || json.market;
    if (!raw) throw new Error('行情结构异常');

    const data = {};
    for (const hrid in raw) {
      const levels = raw[hrid];
      for (const lv in levels) {
        const q = levels[lv] || {};
        const a = q.a > 0 ? q.a : -1;
        const b = q.b > 0 ? q.b : -1;
        if (a === -1 && b === -1) continue;
        if (!data[hrid]) data[hrid] = {};
        data[hrid][lv] = { a: a, b: b };
      }
    }
    try {
      writeStore(MARKET_KEY, { ts: Date.now(), data: data });
    } catch (e) { /* 容量不足 */ }
    return data;
  }

  async function ensureMarket(force) {
    if (rt.loadingMarket) return;
    rt.loadingMarket = true;
    scheduleRender();
    try {
      rt.market = await loadMarket(!!force);
      const cached = readMarketCache();
      rt.marketAt = cached && cached.ts ? cached.ts : Date.now();
      rt.lastError = '';
    } catch (e) {
      rt.lastError = e && e.message ? e.message : String(e);
      const cached = readMarketCache();
      if (cached && !rt.market) {
        rt.market = cached.data;
        rt.marketAt = cached.ts;
      }
    } finally {
      rt.loadingMarket = false;
      scheduleRender();
    }
  }

  function pickPrice(market, hrid, enh, side) {
    const q = market && market[hrid] && market[hrid][String(enh)];
    if (!q) return { value: null, exact: false };
    if (q[side] > 0) return { value: q[side], exact: true };
    const other = side === 'a' ? 'b' : 'a';
    if (q[other] > 0) return { value: q[other], exact: false };
    return { value: null, exact: false };
  }

  function applyOrderBook(m) {
    if (!m || !m.itemHrid) return;
    if (!rt.market) rt.market = {};
    const hrid = m.itemHrid;
    const books = m.orderBooks || [];
    const list = Array.isArray(books) ? books.map(function (b, i) { return [String(i), b]; }) : Object.entries(books);
    for (let i = 0; i < list.length; i++) {
      const lv = list[i][0];
      const b = list[i][1] || {};
      const ask = b.asks && b.asks[0] && b.asks[0].price > 0 ? b.asks[0].price : -1;
      const bid = b.bids && b.bids[0] && b.bids[0].price > 0 ? b.bids[0].price : -1;
      if (ask === -1 && bid === -1) continue;
      if (!rt.market[hrid]) rt.market[hrid] = {};
      rt.market[hrid][lv] = { a: ask, b: bid };
    }
    rt.marketAt = Date.now();
    scheduleRender();
  }

  /* ---------------------------- 评估 ---------------------------- */

  function dedupeEvalSwaps(list) {
    const allHoldKeys = {};
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const loc = s.loc || INV_LOC;
      if (s.all && (loc === INV_LOC || loc.indexOf('/item_locations/market') === 0)) {
        allHoldKeys[s.hrid + '|' + s.enh] = true;
      }
    }
    const byKey = {};
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const loc = s.loc || INV_LOC;
      if (!s.all && allHoldKeys[s.hrid + '|' + s.enh] &&
          (loc === INV_LOC || loc.indexOf('/item_locations/market') === 0)) continue;
      const key = s.all
        ? (s.hrid + '|' + s.enh + '|' + ((loc === INV_LOC || loc.indexOf('/item_locations/market') === 0) ? 'ALL' : loc))
        : (s.hrid + '|' + s.enh + '|' + loc);
      const cur = byKey[key];
      if (!cur) {
        byKey[key] = s;
        out.push(s);
      } else if ((Number(s.qty) || 0) > (Number(cur.qty) || 0)) {
        const idx = out.indexOf(cur);
        if (idx !== -1) out[idx] = s;
        byKey[key] = s;
      }
    }
    return out;
  }

  function evaluate() {
    const gold = rt.gold || 0;
    const evalSwaps = dedupeEvalSwaps(state.swaps);
    const swapQty = new Map();
    for (let i = 0; i < evalSwaps.length; i++) {
      const s = evalSwaps[i];
      const loc = s.loc || INV_LOC;
      if (loc !== INV_LOC && loc.indexOf('/item_locations/market') !== 0) continue;
      const k = s.hrid + '|' + s.enh;
      swapQty.set(k, (swapQty.get(k) || 0) + s.qty);
    }

    let swapsValue = 0;
    for (let i = 0; i < evalSwaps.length; i++) {
      const s = evalSwaps[i];
      const custom = customPriceOf(s);
      const p = custom != null ? { value: custom, exact: true } : pickPrice(rt.market, s.hrid, s.enh, state.settings.swapBasis);
      swapsValue += (p.value || 0) * s.qty * (1 - SWAP_TAX);
    }

    const initialPool = gold + swapsValue;
    let pool = initialPool;
    let totalCost = 0;
    let totalWishValue = 0;
    let fundedValue = 0;
    let unpriced = 0;

    const rows = state.wishes.map(function (w) {
      const key = w.hrid + '|' + w.enh;
      const ownedRaw = locQty(w.hrid, w.enh, INV_LOC) + marketQty(w.hrid, w.enh);
      const owned = Math.max(0, ownedRaw - (swapQty.get(key) || 0));
      const need = Math.max(0, w.qty - owned);
      const q = rt.market && rt.market[w.hrid] && rt.market[w.hrid][String(w.enh)];
      const ask = q && q.a > 0 ? q.a : null;
      const bid = q && q.b > 0 ? q.b : null;
      const marketPick = pickPrice(rt.market, w.hrid, w.enh, state.settings.wishBasis);
      const custom = customPriceOf(w);
      const pick = custom != null ? { value: custom, exact: true } : marketPick;

      if (pick.value == null) {
        unpriced++;
        return {
          id: w.id, hrid: w.hrid, enh: w.enh, qty: w.qty,
          owned: owned, need: need, ask: ask, bid: bid,
          unit: null, unitApprox: false, cost: 0, funded: 0,
          progress: w.qty > 0 ? Math.min(1, owned / w.qty) : 1,
          gap: null, unpriced: true,
          customPrice: custom, basisValue: marketPick.value
        };
      }

      const unit = pick.value;
      const cost = need * unit;
      const funded = Math.min(pool, cost);
      pool -= funded;
      totalCost += cost;
      totalWishValue += w.qty * unit;
      fundedValue += owned * unit + funded;

      return {
        id: w.id, hrid: w.hrid, enh: w.enh, qty: w.qty,
        owned: owned, need: need, ask: ask, bid: bid,
        unit: unit, unitApprox: custom == null && !pick.exact, cost: cost, funded: funded,
        progress: w.qty > 0 ? Math.min(1, (owned + funded / unit) / w.qty) : 1,
        gap: cost - funded, unpriced: false,
        customPrice: custom, basisValue: marketPick.value
      };
    });

    const totalGap = Math.max(0, totalCost - initialPool);
    const overall = totalWishValue > 0 ? Math.min(1, fundedValue / totalWishValue) : 0;
    const daily = Number(state.settings.dailyProfitM) || 0;
    const days = daily > 0 ? Math.ceil(totalGap / (daily * 1e6)) : null;

    return {
      rows: rows, gold: gold, swapsValue: swapsValue, initialPool: initialPool,
      totalCost: totalCost, totalWishValue: totalWishValue, fundedValue: fundedValue,
      totalGap: totalGap, overall: overall, days: days, unpriced: unpriced
    };
  }

  /* ---------------------------- 渲染 ---------------------------- */

  function render() {
    if (!rt.overlay) return;
    if (rt.overlay.style.display === 'none') return;
    try {
      const scroll = rt.overlay.scrollTop;
      const ev = evaluate();
      let body = '';
      if (state.ui.sheet === 'swap') body = swapSheet();
      else if (state.ui.sheet === 'eval') body = evalSheet(ev);
      else body = wishSheet(ev);

      rt.overlay.innerHTML =
        '<div class="mwi-wrap">' +
          '<div class="mwi-top">' +
            '<div class="mwi-left-actions">' +
              '<button class="mwi-btn" data-act="refresh-all"' + ((rt.loadingMarket || rt.inventoryLoading) ? ' disabled' : '') + '>' +
                ((rt.loadingMarket || rt.inventoryLoading) ? '刷新中…' : '刷新') + '</button>' +
              '<button class="mwi-btn" data-act="share-total" title="生成一句攒钱吐槽并填入聊天框">分享</button>' +
            '</div>' +
            '<div class="mwi-title">攒钱计划</div>' +
            '<div class="mwi-actions">' +
              '<button class="mwi-btn danger" data-act="clear">清空</button>' +
            '</div>' +
          '</div>' +
          '<div class="mwi-subtabs">' +
            subtab('wish', '心愿') + subtab('swap', '置换') + subtab('eval', '评估') +
          '</div>' +
          (rt.notice ? '<div class="mwi-notice">' + esc(rt.notice) + '</div>' : '') +
          body +
        '</div>' +
        (rt.modal === 'clear' ? clearModal() : '');

      rt.overlay.scrollTop = scroll;
    } catch (e) {
      console.error('[攒钱] 渲染失败', e);
      rt.overlay.innerHTML = '<div class="mwi-wrap"><div class="mwi-warn">渲染出错：' +
        esc(e && e.message ? e.message : e) + '</div></div>';
    }
  }

  function subtab(id, label) {
    return '<button class="mwi-subtab' + (state.ui.sheet === id ? ' active' : '') +
      '" data-act="sheet" data-sheet="' + id + '">' + label + '</button>';
  }

  function card(k, v) {
    return '<div class="mwi-card"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>';
  }

  function wishSheet(ev) {
    return dataWarnings() + wishAddForm() + wishList(ev);
  }

  function dataWarnings() {
    const w = [];
    if (!rt.catalog) w.push('物品目录未加载：请刷新页面（脚本要读取 localStorage.initClientData）');
    if (!rt.inventory.length) w.push('未读取到库存：请刷新页面并重新进入角色');
    if (rt.namesLoading) w.push('中文物品名加载中…');
    if (rt.namesError) w.push('中文名加载失败：' + rt.namesError);
    if (!w.length) return '';
    return '<div class="mwi-warn">' + w.map(esc).join('<br>') + '</div>';
  }

  function wishAddForm() {
    const d = rt.draft.wish;
    const item = d.hrid && rt.catalog ? rt.catalog[d.hrid] : null;
    let pending = '';
    if (item) {
      const maxEnh = item.maxEnh || 0;
      pending =
        '<div class="mwi-pending">' + icon(d.hrid) +
        '<b>' + esc(displayName(d.hrid, 0)) + '</b>' +
        (maxEnh > 0
          ? '<label>强化 <input class="mwi-input" style="width:58px" type="number" min="0" max="' + maxEnh + '" value="' + esc(d.enh) + '" data-role="wish-enh"></label>'
          : '') +
        '<label>数量 <input class="mwi-input" style="width:64px" type="number" min="1" step="1" value="' + esc(d.qty) + '" data-role="wish-qty"></label>' +
        '<button class="mwi-btn primary" data-act="add-wish">添加</button>' +
        '<button class="mwi-btn" data-act="cancel-wish">取消</button>' +
        '</div>';
    }
    return '<div class="mwi-add">' +
      '<div class="mwi-combo">' +
        '<input class="mwi-input" style="width:100%" data-role="wish-search" autocomplete="off" ' +
          'placeholder="搜索物品（中文 / 英文），选中后设置强化与数量" value="' + esc(d.q) + '">' +
        '<div class="mwi-results" data-role="wish-results" hidden></div>' +
      '</div>' + pending +
    '</div>';
  }

  function wishResultsHtml() {
    if (!rt.catalog) return '<div class="mwi-dim" style="padding:8px">物品目录未加载，请刷新页面</div>';
    const rows = searchCatalog(rt.draft.wish.q, 40);
    if (!rows.length) return '<div class="mwi-dim" style="padding:8px">无匹配物品</div>';
    return rows.map(function (it) {
      const name = displayName(it.hrid, 0);
      const tags = (it.lab ? '<span class="mwi-tag">迷宫</span>' : '') +
        (!it.tradable ? '<span class="mwi-tag warn">不可交易</span>' : '');
      return '<div class="mwi-result" data-act="select-wish" data-hrid="' + esc(it.hrid) +
        '" data-name="' + esc(name) + '">' +
        icon(it.hrid) + '<span>' + esc(name) + '</span>' + tags +
      '</div>';
    }).join('');
  }

  function wishList(ev) {
    if (!state.wishes.length) {
      return '<div class="mwi-dim">还没有心愿物品。搜索并添加你想买的东西。</div>';
    }
    if (!ev) ev = evaluate();
    return '<div class="mwi-section">心愿列表</div>' +
      '<div class="mwi-table">' +
      '<div class="mwi-tr mwi-wish-tr mwi-th">' +
        '<span>#</span><span>物品</span><span class="num mwi-qty">数量</span>' +
        '<span class="num mwi-enh-head">强化</span>' +
        '<span class="num">卖价</span><span class="num">买价</span><span class="num mwi-price-head">自定义</span><span class="num">小计</span><span></span>' +
      '</div>' +
      ev.rows.map(function (r, i) {
        const sell = r.ask == null ? '—' : fmt(r.ask);
        const buy = r.bid == null ? '—' : fmt(r.bid);
        const subtotal = r.unit == null ? '—' : fmt(r.unit * r.qty);
        return '<div class="mwi-tr mwi-wish-tr">' +
          '<span class="mwi-prio">' +
            '<span class="mwi-arrows">' +
              '<button class="mwi-btn" data-act="up-wish" data-id="' + esc(r.id) + '">↑</button>' +
              '<button class="mwi-btn" data-act="down-wish" data-id="' + esc(r.id) + '">↓</button>' +
            '</span>' +
            (i + 1) +
          '</span>' +
          '<span class="mwi-item mwi-wish-name" data-act="share-item" data-id="' + esc(r.id) +
            '" title="' + esc(displayName(r.hrid, r.enh)) + ' · 点击生成吐槽">' +
            icon(r.hrid) + '</span>' +
          '<span class="num mwi-qty">' + r.qty + '</span>' +
          '<span class="num mwi-enh">' + enhCellHtml(r) + '</span>' +
          '<span class="num">' + sell + '</span>' +
          '<span class="num">' + buy + '</span>' +
          '<span class="num mwi-price">' + priceCellHtml('wish', { id: r.id, customPrice: r.customPrice }, r.basisValue) + '</span>' +
          '<span class="num">' + subtotal + '</span>' +
          '<span class="mwi-op"><button class="mwi-btn danger mwi-del" data-act="del-wish" data-id="' + esc(r.id) + '">删除</button></span>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  function swapSheet() {
    return dataWarnings() + actionAddSection() + itemAddSection() + swapAddForm() + actionList() + swapList();
  }

  function actionDataReady() {
    return !!(rt.actionData && (rt.actionData.lifeActions.length || rt.actionData.combat.solo.length ||
      rt.actionData.combat.planet.length || rt.actionData.combat.dungeon.length));
  }

  function lifeActionByHrid(hrid) {
    if (!rt.actionData) return null;
    return rt.actionData.lifeActions.find(function (a) { return a.actionHrid === hrid; }) || null;
  }

  function combatActionByHrid(mode, hrid) {
    if (!rt.actionData || !rt.actionData.combat[mode]) return null;
    return rt.actionData.combat[mode].find(function (a) { return a.actionHrid === hrid; }) || null;
  }

  function lifeActionDisplay(act) {
    if (!act) return '';
    const zh = actionZhName({ hrid: act.actionHrid, actionHrid: act.actionHrid, name: act.actionName || act.name, nameZh: act.nameZh || '' });
    if (zh) return zh;
    return act.name || act.actionName || act.actionHrid;
  }

  function lifeTypeByKey(key) {
    if (!rt.actionData) return null;
    return rt.actionData.lifeTypes.find(function (t) { return t.key === key; }) || null;
  }

  function lifeActionHay(act) {
    const names = [lifeActionDisplay(act), act.actionName, act.name, act.typeLabel, act.categoryName].filter(Boolean);
    for (let i = 0; i < (act.outputs || []).length; i++) names.push(zhName(act.outputs[i]));
    return names.join(' ').toLowerCase();
  }

  function actionAddSection() {
    const d = rt.actionDraft;
    let body = '';
    if (!actionDataReady()) {
      body = '<div class="mwi-dim">动作数据未加载（需要 initClientData 中的动作/怪物数据）。</div>';
    } else if (d.tab === 'combat') {
      body = combatActionForm();
    } else {
      body = lifeActionForm();
    }
    return '<div class="mwi-section">动作添加</div>' +
      '<div class="mwi-action-add">' +
        '<div class="mwi-action-tabs">' +
          '<button class="mwi-btn' + (d.tab === 'life' ? ' primary' : '') + '" data-act="action-tab" data-tab="life">生活</button>' +
          '<button class="mwi-btn' + (d.tab === 'combat' ? ' primary' : '') + '" data-act="action-tab" data-tab="combat">战斗</button>' +
        '</div>' + body +
      '</div>';
  }

  function lifeActionForm() {
    const d = rt.actionDraft;
    const ad = rt.actionData;
    let options = '<option value="">选择生活动作</option>';
    for (let i = 0; i < ad.lifeTypes.length; i++) {
      const t = ad.lifeTypes[i];
      options += '<option value="' + esc(t.key) + '"' + (d.lifeType === t.key ? ' selected' : '') + '>' +
        esc(t.label) + '</option>';
    }
    const type = lifeTypeByKey(d.lifeType);
    const acts = type ? ad.lifeActions.filter(function (a) { return a.typeKey === d.lifeType; }) : [];
    const selected = d.lifeAction ? lifeActionByHrid(d.lifeAction) : null;
    let selectedHtml = '';
    if (selected) {
      const outNames = selected.outputs.map(function (h) { return displayName(h, 0); });
      selectedHtml = '<div class="mwi-action-selected">' +
        '<b>' + esc(selected.typeLabel + ' · ' + lifeActionDisplay(selected)) + '</b>' +
        '<span class="mwi-dim">产出 ' + outNames.length + ' 项</span></div>' +
        (outNames.length ? '' : '<div class="mwi-dim">点金/转换/分解的产出取决于投入物品，暂不自动带入产出。</div>');
    }
    let actionCombo = '';
    if (type) {
      actionCombo = '<div class="mwi-combo mwi-action-combo">' +
        '<input class="mwi-input" data-role="life-action-search" autocomplete="off" ' +
          'placeholder="搜索二级动作（如 翠绿奶牛、杨桃、木板）" value="' + esc(d.lifeActionQuery) + '">' +
        '<div class="mwi-results" data-role="life-action-results" hidden></div>' +
      '</div>';
    }
    return '<div class="mwi-action-form">' +
      '<label class="mwi-field">生活动作 <select class="mwi-select" data-role="life-type">' + options + '</select></label>' +
      actionCombo +
      (type ? '<div class="mwi-dim">可选动作 ' + acts.length + ' 个</div>' : '') +
      selectedHtml +
      '<div class="mwi-action-buttons">' +
        '<button class="mwi-btn primary" data-act="add-action"' + (selected ? '' : ' disabled') + '>添加</button>' +
        '<button class="mwi-btn" data-act="cancel-action">取消</button>' +
      '</div>' +
    '</div>';
  }

  function combatActionForm() {
    const d = rt.actionDraft;
    const ad = rt.actionData;
    const modes = [
      { key: 'solo', label: '单独区域' },
      { key: 'planet', label: '星球区域' },
      { key: 'dungeon', label: '地下城' }
    ];
    let modeBtns = '';
    for (let i = 0; i < modes.length; i++) {
      modeBtns += '<button class="mwi-btn' + (d.combatMode === modes[i].key ? ' primary' : '') +
        '" data-act="combat-mode" data-mode="' + modes[i].key + '">' + modes[i].label + '</button>';
    }
    const selected = d.combatAction ? combatActionByHrid(d.combatMode, d.combatAction) : null;
    let tierHtml = '';
    if (selected) {
      const max = Math.max(0, Number(selected.maxDifficulty) || 0);
      let opts = '';
      for (let t = 0; t <= max; t++) {
        opts += '<option value="' + t + '"' + (Number(d.tier) === t ? ' selected' : '') + '>T' + t + '</option>';
      }
      tierHtml = '<label class="mwi-field">难度 <select class="mwi-select" data-role="combat-tier">' + opts + '</select></label>';
    }
    let selectedHtml = '';
    if (selected) {
      const curTier = Math.max(0, Number(d.tier) || 0);
      const tierOuts = (selected.tierOutputs && selected.tierOutputs[curTier]) || selected.outputs || [];
      selectedHtml = '<div class="mwi-action-selected">' +
        '<b>' + esc(selected.name + ' T' + curTier) + '</b>' +
        '<span class="mwi-dim">产出 ' + tierOuts.length + ' 项</span></div>';
    }
    return '<div class="mwi-action-form">' +
      '<div class="mwi-action-tabs">' + modeBtns + '</div>' +
      '<div class="mwi-combo mwi-action-combo">' +
        '<input class="mwi-input" data-role="combat-action-search" autocomplete="off" ' +
          'placeholder="搜索' + (d.combatMode === 'solo' ? '怪物' : (d.combatMode === 'planet' ? '星球' : '地下城')) + '名称" ' +
          'value="' + esc(d.combatQuery) + '">' +
        '<div class="mwi-results" data-role="combat-action-results" hidden></div>' +
      '</div>' +
      tierHtml + selectedHtml +
      '<div class="mwi-action-buttons">' +
        '<button class="mwi-btn primary" data-act="add-action"' + (selected ? '' : ' disabled') + '>添加</button>' +
        '<button class="mwi-btn" data-act="cancel-action">取消</button>' +
      '</div>' +
    '</div>';
  }

  function lifeActionResultsHtml() {
    const d = rt.actionDraft;
    if (!rt.actionData || !d.lifeType) return '';
    const q = String(d.lifeActionQuery || '').trim().toLowerCase();
    const list = rt.actionData.lifeActions.filter(function (a) {
      if (a.typeKey !== d.lifeType) return false;
      return !q || lifeActionHay(a).indexOf(q) !== -1;
    }).slice(0, 40);
    if (!list.length) return '<div class="mwi-dim" style="padding:8px">没有匹配的生活动作</div>';
    return list.map(function (a) {
      const outNames = a.outputs.map(function (h) { return displayName(h, 0); });
      return '<div class="mwi-result" data-act="select-life-action" data-hrid="' + esc(a.actionHrid) + '">' +
        '<span>' + esc(lifeActionDisplay(a)) + '</span>' +
        '<span class="mwi-dim">' + esc(a.typeLabel) + '</span>' +
        (outNames.length ? '<span class="mwi-dim">' + esc(outNames.slice(0, 2).join('、')) + '</span>' : '') +
      '</div>';
    }).join('');
  }

  function combatActionResultsHtml() {
    const d = rt.actionDraft;
    if (!rt.actionData) return '';
    const q = String(d.combatQuery || '').trim().toLowerCase();
    const list = (rt.actionData.combat[d.combatMode] || []).filter(function (a) {
      if (!q) return true;
      const names = [a.name, a.categoryName];
      for (let i = 0; i < (a.outputs || []).length; i++) names.push(zhName(a.outputs[i]));
      return names.join(' ').toLowerCase().indexOf(q) !== -1;
    }).slice(0, 40);
    if (!list.length) return '<div class="mwi-dim" style="padding:8px">没有匹配的战斗动作</div>';
    return list.map(function (a) {
      return '<div class="mwi-result" data-act="select-combat-action" data-hrid="' + esc(a.actionHrid) + '">' +
        '<span>' + esc(a.name) + '</span>' +
        '<span class="mwi-dim">T0–T' + Math.max(0, a.maxDifficulty) + '</span>' +
      '</div>';
    }).join('');
  }

  function resetActionDraft() {
    rt.actionDraft = {
      tab: rt.actionDraft.tab,
      lifeType: '',
      lifeAction: '',
      lifeActionQuery: '',
      combatMode: rt.actionDraft.combatMode,
      combatAction: '',
      combatQuery: '',
      tier: 0
    };
  }

  function addActionFromDraft() {
    const d = rt.actionDraft;
    const ad = rt.actionData;
    if (!ad) return;
    let act = null;
    let group = null;
    if (d.tab === 'life') {
      act = lifeActionByHrid(d.lifeAction);
      if (!act) return;
      group = {
        kind: 'life',
        mode: 'life',
        typeKey: act.typeKey,
        typeLabel: act.typeLabel,
        groupLabel: act.groupLabel,
        actionHrid: act.actionHrid,
        name: lifeActionDisplay(act),
        tier: 0,
        maxDifficulty: 0,
        categoryHrid: act.categoryHrid
      };
    } else {
      act = combatActionByHrid(d.combatMode, d.combatAction);
      if (!act) return;
      const tier = Math.max(0, Number(d.tier) || 0);
      group = {
        kind: 'combat',
        mode: d.combatMode,
        typeKey: '',
        typeLabel: '',
        groupLabel: '',
        actionHrid: act.actionHrid,
        name: act.name,
        tier: tier,
        maxDifficulty: act.maxDifficulty,
        categoryHrid: act.categoryHrid
      };
    }
    // 战斗动作按所选难度取产出：高难度专属掉落不应出现在低难度清单里
    const actOutputs = (group.kind === 'combat' && act.tierOutputs && act.tierOutputs[group.tier])
      ? act.tierOutputs[group.tier]
      : act.outputs;
    if (!actOutputs || !actOutputs.length) {
      showNotice('该动作没有可自动带入的固定产出');
      return;
    }
    const exists = state.actions.some(function (x) {
      return x.kind === group.kind && x.actionHrid === group.actionHrid && (x.tier || 0) === (group.tier || 0);
    });
    if (exists) {
      showNotice('该动作已在置换动作清单中');
      return;
    }
    const id = uid();
    group.id = id;
    group.outputs = actOutputs.slice();
    state.actions.push(group);
    for (let i = 0; i < actOutputs.length; i++) {
      const hrid = actOutputs[i];
      const key = hrid + '|0|' + INV_LOC;
      const existing = state.swaps.find(function (s) {
        return s.hrid + '|' + s.enh + '|' + (s.loc || INV_LOC) === key;
      });
      if (existing) {
        existing.actionIds = existing.actionIds || [];
        if (existing.actionIds.indexOf(id) === -1) existing.actionIds.push(id);
        existing.all = true;
        existing.loc = INV_LOC;
        if (existing.manual === undefined) existing.manual = true;
      } else {
        state.swaps.push({
          id: uid(),
          hrid: hrid,
          enh: 0,
          qty: 0,
          all: true,
          loc: INV_LOC,
          customPrice: null,
          actionIds: [id],
          manual: false
        });
      }
    }
    rt.expandedActions[id] = false;
    resetActionDraft();
    syncAllSwaps();
    saveState();
    render();
  }

  function actionSwaps(a) {
    if (a.outputs && a.outputs.length) {
      const keys = {};
      for (let i = 0; i < a.outputs.length; i++) keys[a.outputs[i]] = true;
      return state.swaps.filter(function (s) {
        return s.all && s.enh === 0 && (s.loc || INV_LOC) === INV_LOC && keys[s.hrid];
      });
    }
    return state.swaps.filter(function (s) {
      return (s.actionIds || []).indexOf(a.id) !== -1 || s.actionId === a.id;
    });
  }

  function itemAddSection() {
    return '<div class="mwi-section">物品添加</div>';
  }

  function actionList() {
    if (!state.actions.length) {
      return '<div class="mwi-section">置换动作清单</div>' +
        '<div class="mwi-dim">还没有置换动作。</div>';
    }
    return '<div class="mwi-section">置换动作清单</div>' +
      state.actions.map(function (a) {
        const outs = actionSwaps(a);
        const expanded = !!rt.expandedActions[a.id];
        const liveAct = a.kind === 'life' ? lifeActionByHrid(a.actionHrid) : null;
        const shownName = a.kind === 'life' && liveAct ? lifeActionDisplay(liveAct) : a.name;
        const title = a.kind === 'life'
          ? (a.typeLabel + ' · ' + shownName)
          : ('战斗 · ' + a.name + ' T' + (a.tier || 0));
        return '<div class="mwi-action-card">' +
          '<div class="mwi-action-row">' +
            '<div class="mwi-action-main">' +
              '<div class="mwi-action-name">' + esc(title) + '</div>' +
              '<div class="mwi-dim">产出 ' + outs.length + ' 项</div>' +
            '</div>' +
            '<button class="mwi-btn" data-act="toggle-action" data-id="' + esc(a.id) + '">' + (expanded ? '收起' : '展开') + '</button>' +
            '<button class="mwi-btn danger" data-act="del-action" data-id="' + esc(a.id) + '">删除</button>' +
          '</div>' +
          (expanded ? '<div class="mwi-action-items">' +
            (outs.length ? swapTableHtml(outs, a.id) : '<div class="mwi-dim">该动作下暂无产出物品。</div>') +
          '</div>' : '') +
        '</div>';
      }).join('');
  }

  function swapAddForm() {
    const d = rt.draft.swap;
    let pending = '';
    if (d.hrid) {
      const loc = d.loc || INV_LOC;
      const baseStock = locQty(d.hrid, d.enh, loc);
      const allStock = allQty(d.hrid, d.enh, loc);
      const ownedQty = locQty(d.hrid, d.enh, INV_LOC) + marketQty(d.hrid, d.enh);
      const stock = d.all ? allStock : baseStock;
      const avail = Math.max(0, baseStock - swapAssigned(d.hrid, d.enh, loc));
      const shown = d.all ? allStock : avail;
      pending =
        '<div class="mwi-pending">' + icon(d.hrid) +
        '<b>' + esc(displayName(d.hrid, d.enh)) + '</b>' +
        '<span class="mwi-dim">拥有 ' + fmtQty(ownedQty) + '</span>' +
        '<span class="mwi-dim" title="' + locLabel(loc) + ' ' + stock + '">' +
          locLabel(loc) + ' ' + fmtQty(shown) + '</span>' +
        '<label>数量 <input class="mwi-input" style="width:64px" type="number" min="1" max="' + Math.max(1, shown) +
          '" value="' + esc(d.all ? allStock : d.qty) + '" data-role="swap-qty"' + (d.all ? ' disabled' : '') + '></label>' +
        '<label class="mwi-check"><input type="checkbox" data-role="swap-all"' + (d.all ? ' checked' : '') +
          (allStock <= 0 ? ' disabled' : '') + '> 全部</label>' +
        '<button class="mwi-btn primary" data-act="add-swap"' + (shown <= 0 ? ' disabled' : '') + '>添加</button>' +
        '<button class="mwi-btn" data-act="cancel-swap">取消</button>' +
        '</div>';
    }
    return '<div class="mwi-add">' +
      '<div class="mwi-combo">' +
        '<input class="mwi-input" style="width:100%" data-role="swap-search" autocomplete="off" ' +
          'placeholder="从库存、装备、市场挂单中选择要置换的物品（按名称搜索）" value="' + esc(d.q) + '">' +
        '<div class="mwi-results" data-role="swap-results" hidden></div>' +
      '</div>' + pending +
    '</div>';
  }

  function swapResultsHtml() {
    const q = String(rt.draft.swap.q || '').trim().toLowerCase();
    const entries = swapEntries().filter(function (e) {
      if (!q) return true;
      const it = rt.catalog && rt.catalog[e.hrid];
      const lab = isLabyrinth(e.hrid, it && it.category);
      const zh = String(zhName(e.hrid) || '').toLowerCase();
      const en = String((it && it.name) || '').toLowerCase();
      const extra = [];
      if (/_cape(_refined)?$/.test(e.hrid)) extra.push('披风', '斗篷');
      if (/lodestone$/.test(e.hrid)) extra.push('磁石', '路标');
      const hay = zh + ' ' + en + ' ' + e.hrid.toLowerCase() + (lab ? ' 迷宫 迷宮 labyrinth' : '') + ' ' + extra.join(' ');
      return hay.indexOf(q) !== -1;
    });
    entries.sort(function (a, b) {
      return locRank(a.loc) - locRank(b.loc) || a.hrid.localeCompare(b.hrid) || a.enh - b.enh;
    });
    const shown = [];
    const counts = {};
    for (let i = 0; i < entries.length && shown.length < 40; i++) {
      const e = entries[i];
      const max = e.loc === INV_LOC ? 16 : 12;
      if ((counts[e.loc] || 0) >= max) continue;
      counts[e.loc] = (counts[e.loc] || 0) + 1;
      shown.push(e);
    }
    if (!shown.length) {
      let hint = '';
      if (q) {
        const cat = searchCatalog(q, 8);
        if (cat.length) {
          hint = '<div class="mwi-dim" style="padding:0 8px 8px">物品目录里有：' +
            cat.map(function (r) { return esc(r.nameZh || r.name); }).join('、') +
            '；但当前库存/装备/挂单中没有。确认已拥有后点右上角「刷新」，或重新进入角色。</div>';
        }
      }
      return '<div class="mwi-dim" style="padding:8px">库存、装备、市场挂单中没有匹配物品</div>' + hint;
    }
    const actionKeys = actionItemKeys();
    return shown.map(function (e) {
      const it = rt.catalog && rt.catalog[e.hrid];
      const lab = isLabyrinth(e.hrid, it && it.category);
      const tags = (lab ? '<span class="mwi-tag">迷宫</span>' : '') +
        (it && !it.tradable ? '<span class="mwi-tag warn">不可交易</span>' : '');
      if (actionKeys[e.hrid + '|' + e.enh]) {
        return '<div class="mwi-result disabled" title="已在置换动作清单中，请到动作清单查看">' +
          icon(e.hrid) + '<span>' + esc(displayName(e.hrid, e.enh)) + '</span>' + tags +
          '<span class="mwi-dim">已在动作产出中</span></div>';
      }
      return '<div class="mwi-result" data-act="select-swap" data-hrid="' + esc(e.hrid) +
        '" data-enh="' + e.enh + '" data-loc="' + esc(e.loc) + '" data-name="' + esc(displayName(e.hrid, e.enh)) + '">' +
        icon(e.hrid) + '<span>' + esc(displayName(e.hrid, e.enh)) + '</span>' + tags +
        '<span class="mwi-dim" title="' + locLabel(e.loc) + ' ' + e.qty + '">' +
          locLabel(e.loc) + ' ' + fmtQty(e.qty) + '</span></div>';
    }).join('');
  }

  function swapTableHtml(list, actionId) {
    const swapTaxFactor = 1 - SWAP_TAX;
    return '<div class="mwi-table">' +
      '<div class="mwi-tr mwi-swap-tr mwi-th">' +
        '<span>物品</span><span class="num mwi-qty">数量</span><span class="num">卖价</span>' +
        '<span class="num">买价</span><span class="num mwi-price-head">自定义</span><span class="num">税后小计</span><span></span>' +
      '</div>' +
      list.map(function (s) {
        const q = rt.market && rt.market[s.hrid] && rt.market[s.hrid][String(s.enh)];
        const ask = q && q.a > 0 ? q.a : null;
        const bid = q && q.b > 0 ? q.b : null;
        const custom = customPriceOf(s);
        const p = custom != null ? { value: custom, exact: true } : pickPrice(rt.market, s.hrid, s.enh, state.settings.swapBasis);
        const subtotal = p.value == null ? '—' : fmt(p.value * s.qty * swapTaxFactor);
        const loc = s.loc || INV_LOC;
        const stock = locQty(s.hrid, s.enh, loc);
        const invStock = locQty(s.hrid, s.enh, INV_LOC);
        const mktStock = marketQty(s.hrid, s.enh);
        const qtyCell = s.all
          ? '<span class="num mwi-qty mwi-all-cell" title="库存：' + invStock + ' 市场：' + mktStock + '"><span class="mwi-tag mwi-all-tag" title="库存：' + invStock + ' 市场：' + mktStock + '">全部</span></span>'
          : '<span class="num mwi-qty" title="' + esc('数量 ' + s.qty + '（' + locLabel(loc) + '）') + '">' + fmtQty(s.qty) + '</span>';
        return '<div class="mwi-tr mwi-swap-tr">' +
          iconLink(s.hrid, s.enh, displayName(s.hrid, s.enh) + '（' + locLabel(loc) + ' ' + stock + '）· 点击查看市场') +
          qtyCell +
          '<span class="num">' + (ask == null ? '—' : fmt(ask)) + '</span>' +
          '<span class="num">' + (bid == null ? '—' : fmt(bid)) + '</span>' +
          '<span class="num mwi-price">' + priceCellHtml('swap', s, p.value) + '</span>' +
          '<span class="num">' + subtotal + '</span>' +
          '<span class="mwi-op"><button class="mwi-btn danger mwi-del" data-act="del-swap" data-id="' + esc(s.id) + '"' +
            (actionId ? ' data-action-id="' + esc(actionId) + '"' : '') + '>删除</button></span>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  function actionItemKeys() {
    const keys = {};
    for (let i = 0; i < state.actions.length; i++) {
      const outs = state.actions[i].outputs || [];
      for (let j = 0; j < outs.length; j++) keys[outs[j] + '|0'] = true;
    }
    for (let i = 0; i < state.swaps.length; i++) {
      const s = state.swaps[i];
      if (s.actionIds && s.actionIds.length) keys[s.hrid + '|' + s.enh] = true;
    }
    return keys;
  }

  function swapList() {
    const actionKeys = actionItemKeys();
    const list = state.swaps.filter(function (s) {
      if ((s.actionIds && s.actionIds.length) || s.actionId) return false;
      return !actionKeys[s.hrid + '|' + s.enh];
    });
    if (!list.length) {
      return '<div class="mwi-section">置换物品清单</div>' +
        '<div class="mwi-dim">当前没有独立的置换物品；动作产出请在置换动作清单中展开查看。</div>';
    }
    return '<div class="mwi-section">置换物品清单</div>' +
      swapTableHtml(list) +
      '<div class="mwi-dim" style="margin-top:6px">置换卖出按 4% 扣税（按买价或卖价估值都扣）；心愿购买不扣税。装备/市场挂单的物品需要先卸下/下架再卖出。</div>';
  }

  function evalSheet(ev) {
    const marketTime = rt.marketAt ? new Date(rt.marketAt).toLocaleString('zh-CN', { hour12: false }) : '未加载';
    const daily = state.settings.dailyProfitM || '';

    return '<div class="mwi-cards">' +
        card('当前金币', fmt(ev.gold)) +
        card('置换市值', fmt(ev.swapsValue)) +
        card('心愿总价', fmt(ev.totalWishValue)) +
        card('还差', fmt(ev.totalGap)) +
        card('总进度', pct(ev.overall)) +
        card('预计天数', ev.days == null ? '—' : ev.days + ' 天') +
      '</div>' +
      '<div class="mwi-basis">心愿价格 ' + basisGroup('wish', state.settings.wishBasis) +
        ' · 置换价格 ' + basisGroup('swap', state.settings.swapBasis) +
        ' <span class="mwi-dim">行情：' + esc(marketTime) + '</span></div>' +
      warnings(ev) +
      evalRows(ev) +
      '<div class="mwi-daily">每日利润 <input class="mwi-input" style="width:90px" type="number" min="0" step="1" ' +
        'data-role="daily" value="' + esc(daily) + '" placeholder="如 100"> M</div>';
  }

  function basisGroup(kind, current) {
    function btn(v, label) {
      return '<button class="mwi-btn' + (current === v ? ' primary' : '') + '" data-act="basis" data-kind="' +
        kind + '" data-basis="' + v + '">' + label + '</button>';
    }
    return btn('a', '卖价') + ' ' + btn('b', '买价');
  }

  function warnings(ev) {
    const w = [];
    if (!rt.catalog) w.push('物品目录未加载：请刷新页面（脚本要读取 initClientData）');
    if (!rt.inventory.length) w.push('未读取到库存：请刷新页面并重新进入角色');
    if (!rt.market) w.push('市场行情未加载：点击左上角「刷新价格」');
    if (ev.unpriced) w.push(ev.unpriced + ' 件心愿物品无报价，未计入总额');
    if (rt.lastError) w.push('行情错误：' + rt.lastError);
    if (!w.length) return '';
    return '<div class="mwi-warn">' + w.map(esc).join('<br>') + '</div>';
  }

  function evalRows(ev) {
    if (!ev.rows.length) return '<div class="mwi-dim">心愿区为空。</div>';
    return ev.rows.map(function (r, i) {
      return '<div class="mwi-row">' +
        iconLink(r.hrid, r.enh, displayName(r.hrid, r.enh) + ' · 点击查看市场') +
        '<div class="mwi-grow">' +
          '<div class="mwi-name mwi-share-link" data-act="share-item" data-id="' + esc(r.id) +
            '" title="点击生成吐槽">' + (i + 1) + '. ' + esc(displayName(r.hrid, r.enh)) +
            (r.progress >= 1 ? ' <span class="mwi-ok">已完成</span>' : '') + '</div>' +
          '<div class="mwi-progress"><i style="width:' + (r.progress * 100).toFixed(1) + '%"></i></div>' +
          '<div class="mwi-dim">已攒 ' + pct(r.progress) +
            ' · 还差 ' + (r.gap == null ? '—' : fmt(r.gap)) +
            ' · 成本 ' + (r.cost ? fmt(r.cost) : '—') + (r.customPrice ? '（自定）' : '') +
            ' · 已拥有 ' + r.owned + '/' + r.qty + '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function clearModal() {
    return '<div class="mwi-modal-mask"><div class="mwi-modal">' +
      '<div style="font-weight:600;margin-bottom:8px">确认清空？</div>' +
      '<div class="mwi-dim">将清空心愿区（' + state.wishes.length + ' 项）和置换区（' + state.swaps.length +
        ' 项），此操作不可撤销。</div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">' +
        '<button class="mwi-btn" data-act="cancel-clear">取消</button>' +
        '<button class="mwi-btn danger" data-act="confirm-clear">确认清空</button>' +
      '</div>' +
    '</div></div>';
  }

  /* ---------------------------- 事件 ---------------------------- */

  function bindOverlay(ov) {
    ov.addEventListener('click', onClick);
    ov.addEventListener('input', onInput);
    ov.addEventListener('change', onChange);
    ov.addEventListener('focusin', onFocusIn);
    ov.addEventListener('focusout', onFocusOut);
    ov.addEventListener('keydown', onKeyDown);
  }

  function onClick(e) {
    if (e.target.classList && e.target.classList.contains('mwi-modal-mask')) {
      rt.modal = null;
      render();
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el || !rt.overlay || !rt.overlay.contains(el)) return;
    const act = el.dataset.act;

    if (act === 'sheet') {
      rt.priceEdit = null;
      state.ui.sheet = el.dataset.sheet;
      saveState(); render(); return;
    }
    if (act === 'basis') {
      rt.priceEdit = null;
      state.settings[el.dataset.kind === 'wish' ? 'wishBasis' : 'swapBasis'] = el.dataset.basis;
      saveState(); render(); return;
    }
    if (act === 'edit-price') {
      const kind = el.dataset.kind;
      const arr = kind === 'wish' ? state.wishes : state.swaps;
      const entry = arr.find(function (x) { return x.id === el.dataset.id; });
      if (!entry) return;
      const basis = kind === 'wish' ? state.settings.wishBasis : state.settings.swapBasis;
      const p = pickPrice(rt.market, entry.hrid, entry.enh, basis);
      const custom = customPriceOf(entry);
      rt.priceEdit = {
        kind: kind,
        id: entry.id,
        value: String(custom != null ? custom : (p.value != null ? Math.round(p.value) : ''))
      };
      render();
      setTimeout(function () {
        const inp = rt.overlay && rt.overlay.querySelector('[data-role="price-input"]');
        if (inp) { inp.focus(); inp.select(); }
      }, 0);
      return;
    }
    if (act === 'edit-enh') {
      const entry = state.wishes.find(function (x) { return x.id === el.dataset.id; });
      if (!entry) return;
      const maxEnh = maxEnhOf(entry.hrid);
      if (maxEnh <= 0) return;
      rt.enhEdit = { id: entry.id, value: String(entry.enh || 0) };
      render();
      setTimeout(function () {
        const inp = rt.overlay && rt.overlay.querySelector('[data-role="enh-input"]');
        if (inp) { inp.focus(); inp.select(); }
      }, 0);
      return;
    }
    if (act === 'goto-market') {
      try {
        gotoMarket(el.dataset.hrid, Number(el.dataset.enh) || 0);
      } catch (e) { /* 跳转失败不影响其它功能 */ }
      return;
    }
    if (act === 'action-tab') {
      rt.actionDraft.tab = el.dataset.tab === 'combat' ? 'combat' : 'life';
      render(); return;
    }
    if (act === 'combat-mode') {
      rt.actionDraft.combatMode = el.dataset.mode || 'solo';
      rt.actionDraft.combatAction = '';
      rt.actionDraft.combatQuery = '';
      rt.actionDraft.tier = 0;
      render(); return;
    }
    if (act === 'select-life-action') {
      const act = lifeActionByHrid(el.dataset.hrid);
      if (!act) return;
      rt.actionDraft.lifeAction = act.actionHrid;
      rt.actionDraft.lifeActionQuery = lifeActionDisplay(act);
      render(); return;
    }
    if (act === 'select-combat-action') {
      const act = combatActionByHrid(rt.actionDraft.combatMode, el.dataset.hrid);
      if (!act) return;
      rt.actionDraft.combatAction = act.actionHrid;
      rt.actionDraft.combatQuery = act.name;
      rt.actionDraft.tier = 0;
      render(); return;
    }
    if (act === 'add-action') {
      addActionFromDraft(); return;
    }
    if (act === 'cancel-action') {
      resetActionDraft(); render(); return;
    }
    if (act === 'toggle-action') {
      const id = el.dataset.id;
      rt.expandedActions[id] = !rt.expandedActions[id];
      render(); return;
    }
    if (act === 'del-action') {
      const id = el.dataset.id;
      const a = state.actions.find(function (x) { return x.id === id; });
      if (a) {
        const hrids = a.outputs && a.outputs.length
          ? a.outputs.slice()
          : state.swaps.filter(function (s) { return (s.actionIds || []).indexOf(id) !== -1; })
              .map(function (s) { return s.hrid; });
        const drop = {};
        for (let i = 0; i < hrids.length; i++) {
          const sw = state.swaps.find(function (s) {
            return s.hrid === hrids[i] && s.enh === 0 && (s.loc || INV_LOC) === INV_LOC;
          });
          if (!sw) continue;
          sw.actionIds = (sw.actionIds || []).filter(function (x) { return x !== id; });
          if (!sw.actionIds.length && sw.manual === false) drop[sw.id] = true;
        }
        state.swaps = state.swaps.filter(function (s) { return !drop[s.id]; });
        state.actions = state.actions.filter(function (x) { return x.id !== id; });
      }
      if (rt.priceEdit) rt.priceEdit = null;
      delete rt.expandedActions[id];
      saveState(); render(); return;
    }
    if (act === 'share-total') {
      // 分享失败不影响其它功能，静默处理
      try { insertToChat(totalShareText(evaluate())); } catch (e) { /* ignore */ }
      return;
    }
    if (act === 'share-item') {
      try {
        const id = el.dataset.id;
        const ev = evaluate();
        const row = ev.rows.find(function (x) { return x.id === id; });
        if (row) insertToChat(itemShareText(row));
      } catch (e) { /* ignore */ }
      return;
    }
    if (act === 'refresh-all') {
      if (rt.loadingMarket || rt.inventoryLoading) return;
      ensureMarket(true);
      refreshInventory();
      return;
    }
    if (act === 'refresh') {
      ensureMarket(true); return;
    }
    if (act === 'refresh-inventory') {
      refreshInventory(); return;
    }
    if (act === 'clear') {
      rt.modal = 'clear'; render(); return;
    }
    if (act === 'cancel-clear') {
      rt.modal = null; render(); return;
    }
    if (act === 'confirm-clear') {
      rt.priceEdit = null;
      state.wishes = [];
      state.swaps = [];
      state.actions = [];
      rt.expandedActions = {};
      rt.modal = null;
      saveState(); render(); return;
    }
    if (act === 'add-wish') {
      addWish(); return;
    }
    if (act === 'cancel-wish') {
      resetDraft('wish'); render(); return;
    }
    if (act === 'select-wish') {
      const d = rt.draft.wish;
      d.hrid = el.dataset.hrid;
      d.q = el.dataset.name || displayName(d.hrid, 0);
      d.enh = 0;
      d.qty = 1;
      render(); return;
    }
    if (act === 'up-wish') {
      moveWish(el.dataset.id, -1); return;
    }
    if (act === 'down-wish') {
      moveWish(el.dataset.id, 1); return;
    }
    if (act === 'del-wish') {
      if (rt.priceEdit && rt.priceEdit.id === el.dataset.id) rt.priceEdit = null;
      if (rt.enhEdit && rt.enhEdit.id === el.dataset.id) rt.enhEdit = null;
      state.wishes = state.wishes.filter(function (w) { return w.id !== el.dataset.id; });
      saveState(); render(); return;
    }
    if (act === 'add-swap') {
      addSwap(); return;
    }
    if (act === 'cancel-swap') {
      resetDraft('swap'); render(); return;
    }
    if (act === 'select-swap') {
      const d = rt.draft.swap;
      d.hrid = el.dataset.hrid;
      d.enh = Number(el.dataset.enh) || 0;
      d.q = el.dataset.name || displayName(d.hrid, d.enh);
      d.loc = el.dataset.loc || INV_LOC;
      const assigned = swapAssigned(d.hrid, d.enh, d.loc);
      const avail = Math.max(0, locQty(d.hrid, d.enh, d.loc) - assigned);
      d.qty = d.loc.indexOf('/item_locations/market') === 0 ? Math.max(1, avail) : 1;
      d.all = false;
      render(); return;
    }
    if (act === 'del-swap') {
      if (rt.priceEdit && rt.priceEdit.id === el.dataset.id) rt.priceEdit = null;
      const actionId = el.dataset.actionId;
      const removed = state.swaps.find(function (s) { return s.id === el.dataset.id; });
      if (!removed) return;
      if (actionId) {
        const a = state.actions.find(function (x) { return x.id === actionId; });
        if (a && a.outputs) a.outputs = a.outputs.filter(function (h) { return h !== removed.hrid; });
        removed.actionIds = (removed.actionIds || []).filter(function (x) { return x !== actionId; });
        if (!removed.actionIds.length && removed.manual === false) {
          state.swaps = state.swaps.filter(function (s) { return s.id !== removed.id; });
        }
        if (a && (!a.outputs || !a.outputs.length)) {
          state.actions = state.actions.filter(function (x) { return x.id !== a.id; });
          delete rt.expandedActions[a.id];
        }
      } else {
        state.swaps = state.swaps.filter(function (s) { return s.id !== removed.id; });
        state.actions.forEach(function (a) {
          if (a.outputs) a.outputs = a.outputs.filter(function (h) { return h !== removed.hrid; });
        });
        const empty = {};
        state.actions = state.actions.filter(function (a) {
          if (!a.outputs || !a.outputs.length) { empty[a.id] = true; return false; }
          return true;
        });
        Object.keys(empty).forEach(function (id) { delete rt.expandedActions[id]; });
      }
      saveState(); render(); return;
    }
  }

  function onInput(e) {
    const role = e.target.dataset ? e.target.dataset.role : '';
    if (!role) return;
    if (role === 'wish-search') {
      rt.draft.wish.q = e.target.value;
      renderResultsOnly('wish');
    } else if (role === 'swap-search') {
      rt.draft.swap.q = e.target.value;
      renderResultsOnly('swap');
    } else if (role === 'wish-qty') {
      rt.draft.wish.qty = e.target.value;
    } else if (role === 'wish-enh') {
      rt.draft.wish.enh = e.target.value;
    } else if (role === 'swap-qty') {
      rt.draft.swap.qty = e.target.value;
    } else if (role === 'life-action-search') {
      const d = rt.actionDraft;
      d.lifeActionQuery = e.target.value;
      d.lifeAction = '';
      const sel = rt.overlay && rt.overlay.querySelector('.mwi-action-selected');
      if (sel) sel.hidden = true;
      const addBtn = rt.overlay && rt.overlay.querySelector('[data-act="add-action"]');
      if (addBtn) addBtn.disabled = true;
      const box = rt.overlay && rt.overlay.querySelector('[data-role="life-action-results"]');
      if (box) { box.hidden = false; box.innerHTML = lifeActionResultsHtml(); }
    } else if (role === 'combat-action-search') {
      const d = rt.actionDraft;
      d.combatQuery = e.target.value;
      d.combatAction = '';
      const sel = rt.overlay && rt.overlay.querySelector('.mwi-action-selected');
      if (sel) sel.hidden = true;
      const addBtn = rt.overlay && rt.overlay.querySelector('[data-act="add-action"]');
      if (addBtn) addBtn.disabled = true;
      const box = rt.overlay && rt.overlay.querySelector('[data-role="combat-action-results"]');
      if (box) { box.hidden = false; box.innerHTML = combatActionResultsHtml(); }
    } else if (role === 'price-input') {
      if (rt.priceEdit) rt.priceEdit.value = e.target.value;
    }
  }

  function commitPriceEdit() {
    if (!rt.priceEdit) return;
    const edit = rt.priceEdit;
    rt.priceEdit = null;
    const arr = edit.kind === 'wish' ? state.wishes : state.swaps;
    const entry = arr.find(function (x) { return x.id === edit.id; });
    if (!entry) { render(); return; }
    const n = Number(edit.value);
    entry.customPrice = isFinite(n) && n > 0 ? Math.floor(n) : null;
    saveState();
    setTimeout(render, 0);
  }

  /**
   * 提交心愿强化等级修改。
   * 若改后的 (hrid, enh) 与另一条心愿重复，则合并数量，避免出现两条同物品同强化。
   */
  function commitEnhEdit() {
    if (!rt.enhEdit) return;
    const edit = rt.enhEdit;
    rt.enhEdit = null;
    const entry = state.wishes.find(function (x) { return x.id === edit.id; });
    if (!entry) { render(); return; }
    const maxEnh = maxEnhOf(entry.hrid);
    if (maxEnh <= 0) { setTimeout(render, 0); return; }
    const next = clampInt(edit.value, 0, maxEnh);
    if (next === entry.enh) { setTimeout(render, 0); return; }

    // 合并到已存在的同物品同强化条目
    const dup = state.wishes.find(function (x) {
      return x !== entry && x.hrid === entry.hrid && x.enh === next;
    });
    if (dup) {
      dup.qty += entry.qty;
      if (dup.customPrice == null && entry.customPrice != null) dup.customPrice = entry.customPrice;
      state.wishes = state.wishes.filter(function (x) { return x !== entry; });
    } else {
      entry.enh = next;
    }
    saveState();
    setTimeout(render, 0);
  }

  function onChange(e) {
    const role = e.target.dataset ? e.target.dataset.role : '';
    if (role === 'daily') {
      state.settings.dailyProfitM = Math.max(0, Number(e.target.value) || 0);
      saveState(); render();
    } else if (role === 'wish-enh') {
      const item = rt.draft.wish.hrid && rt.catalog ? rt.catalog[rt.draft.wish.hrid] : null;
      const max = item ? (item.maxEnh || 0) : 0;
      const v = clampInt(e.target.value, 0, max);
      rt.draft.wish.enh = v;
      e.target.value = v;
    } else if (role === 'swap-all') {
      const d = rt.draft.swap;
      d.all = !!e.target.checked;
      if (d.all && d.hrid) d.qty = locQty(d.hrid, d.enh, d.loc || INV_LOC);
      render();
    } else if (role === 'life-type') {
      const d = rt.actionDraft;
      d.lifeType = e.target.value;
      d.lifeAction = '';
      d.lifeActionQuery = '';
      const t = lifeTypeByKey(d.lifeType);
      if (t && t.actionHrid) {
        const act = lifeActionByHrid(t.actionHrid);
        if (act) {
          d.lifeAction = act.actionHrid;
          d.lifeActionQuery = lifeActionDisplay(act);
        }
      }
      render();
    } else if (role === 'combat-tier') {
      rt.actionDraft.tier = Math.max(0, Number(e.target.value) || 0);
      render();
    } else if (role === 'price-input') {
      if (rt.priceEdit) rt.priceEdit.value = e.target.value;
      commitPriceEdit();
    } else if (role === 'enh-input') {
      if (rt.enhEdit) rt.enhEdit.value = e.target.value;
      commitEnhEdit();
    }
  }

  function onFocusIn(e) {
    const role = e.target.dataset ? e.target.dataset.role : '';
    if (role === 'life-action-search') {
      const box = rt.overlay.querySelector('[data-role="life-action-results"]');
      if (box) { box.hidden = false; box.innerHTML = lifeActionResultsHtml(); }
      return;
    }
    if (role === 'combat-action-search') {
      const box = rt.overlay.querySelector('[data-role="combat-action-results"]');
      if (box) { box.hidden = false; box.innerHTML = combatActionResultsHtml(); }
      return;
    }
    if (role !== 'wish-search' && role !== 'swap-search') return;
    const kind = role === 'wish-search' ? 'wish' : 'swap';
    const box = rt.overlay.querySelector('[data-role="' + kind + '-results"]');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = kind === 'wish' ? wishResultsHtml() : swapResultsHtml();
  }

  function onKeyDown(e) {
    const role = e.target.dataset ? e.target.dataset.role : '';
    if (role === 'enh-input') {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        if (rt.enhEdit) rt.enhEdit.value = e.target.value;
        commitEnhEdit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        rt.enhEdit = null;
        render();
      }
      return;
    }
    if (role !== 'price-input') return;
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      if (rt.priceEdit) rt.priceEdit.value = e.target.value;
      commitPriceEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      rt.priceEdit = null;
      render();
    }
  }

  function onFocusOut(e) {
    const role = e.target.dataset ? e.target.dataset.role : '';
    if (role === 'enh-input' && rt.enhEdit) {
      rt.enhEdit.value = e.target.value;
      commitEnhEdit();
    } else if (role === 'price-input' && rt.priceEdit) {
      rt.priceEdit.value = e.target.value;
      commitPriceEdit();
    }
    // 输入期间被推迟的界面刷新，失焦后再执行
    if (renderDeferred) {
      setTimeout(function () {
        if (!isOverlayEditing()) scheduleRender();
      }, 0);
    }
  }

  let resultsTimer = null;
  function renderResultsOnly(kind) {
    if (!rt.overlay) return;
    if (resultsTimer) clearTimeout(resultsTimer);
    resultsTimer = setTimeout(function () {
      resultsTimer = null;
      const box = rt.overlay && rt.overlay.querySelector('[data-role="' + kind + '-results"]');
      if (!box) return;
      const d = rt.draft[kind];
      box.hidden = !d.q;
      box.innerHTML = kind === 'wish' ? wishResultsHtml() : swapResultsHtml();
    }, 60);
  }

  function resetDraft(kind) {
    rt.draft[kind] = { q: '', hrid: null, enh: 0, qty: 1, all: false, loc: INV_LOC };
  }

  function addWish() {
    const d = rt.draft.wish;
    if (!d.hrid) return;
    const item = rt.catalog ? rt.catalog[d.hrid] : null;
    const maxEnh = item ? (item.maxEnh || 0) : 0;
    const enh = clampInt(d.enh, 0, maxEnh);
    const qty = Math.max(1, Math.floor(Number(d.qty) || 1));
    const ex = state.wishes.find(function (w) { return w.hrid === d.hrid && w.enh === enh; });
    if (ex) ex.qty += qty;
    else state.wishes.push({ id: uid(), hrid: d.hrid, enh: enh, qty: qty, customPrice: null });
    resetDraft('wish');
    saveState(); render();
  }

  function addSwap() {
    const d = rt.draft.swap;
    if (!d.hrid) return;
    const enh = Number(d.enh) || 0;
    const loc = d.loc || INV_LOC;
    const allStock = allQty(d.hrid, enh, loc);
    const all = !!d.all;
    const same = function (s) {
      return s.hrid === d.hrid && s.enh === enh && (s.loc || INV_LOC) === loc;
    };

    if (all) {
      const stock = allStock;
      if (stock <= 0) return;
      const allSame = state.swaps.filter(function (s) { return s.all && same(s); });
      if (allSame.length) {
        const keep = allSame[0];
        keep.qty = stock;
        state.swaps = state.swaps.filter(function (s) { return s === keep || !same(s); });
      } else {
        state.swaps = state.swaps.filter(function (s) { return !same(s); });
        state.swaps.push({ id: uid(), hrid: d.hrid, enh: enh, qty: stock, all: true, loc: loc, customPrice: null, manual: true, actionIds: [] });
      }
      syncAllSwaps();
      resetDraft('swap');
      saveState(); render();
      return;
    }

    const assigned = swapAssigned(d.hrid, enh, loc);
    const stock = locQty(d.hrid, enh, loc);
    const max = Math.max(0, stock - assigned);
    if (max <= 0) return;
    const qty = Math.min(max, Math.max(1, Math.floor(Number(d.qty) || 1)));
    state.swaps.push({ id: uid(), hrid: d.hrid, enh: enh, qty: qty, all: false, loc: loc, customPrice: null, manual: true, actionIds: [] });
    syncAllSwaps();
    resetDraft('swap');
    saveState(); render();
  }

  function moveWish(id, delta) {
    const i = state.wishes.findIndex(function (w) { return w.id === id; });
    if (i < 0) return;
    const j = i + delta;
    if (j < 0 || j >= state.wishes.length) return;
    const t = state.wishes[i];
    state.wishes[i] = state.wishes[j];
    state.wishes[j] = t;
    saveState(); render();
  }

  /* ---------------------------- 注入 ---------------------------- */

  function findTablist() {
    const lists = Array.prototype.slice.call(document.querySelectorAll('[role="tablist"]'));
    let best = null;
    let bestScore = 0;
    for (let i = 0; i < lists.length; i++) {
      const text = lists[i].textContent || '';
      let score = 0;
      for (let k = 0; k < LOCATIONS.length; k++) {
        if (text.indexOf(LOCATIONS[k]) !== -1) score++;
      }
      if (score > bestScore) { best = lists[i]; bestScore = score; }
    }
    return bestScore >= 2 ? best : null;
  }

  function findHost(list) {
    let node = list.closest('.MuiTabs-root') || list.parentElement;
    let cur = node;
    for (let i = 0; i < 5 && cur && cur !== document.body; i++) {
      if (cur.querySelector && cur.querySelector('[role="tabpanel"]')) return cur;
      cur = cur.parentElement;
    }
    return node && node.parentElement ? node.parentElement : (node || document.body);
  }

  function makeTab(list) {
    const tabs = list ? list.querySelectorAll('[role="tab"]') : [];
    let src = null;
    for (let i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute('aria-selected') !== 'true' && tabs[i].textContent.trim()) {
        src = tabs[i];
        break;
      }
    }
    if (!src && tabs.length) src = tabs[0];

    const tab = document.createElement('button');
    tab.type = 'button';
    if (src) {
      let cls = src.className || '';
      cls = cls.replace(/\bMui-selected\b/g, '').replace(/\bactive\b/g, '').trim();
      tab.className = cls + ' mwi-tab';
      const srcWrap = src.querySelector('.MuiTab-wrapper');
      const wrap = document.createElement('span');
      wrap.className = srcWrap ? srcWrap.className : 'MuiTab-wrapper';
      wrap.textContent = '攒钱';
      tab.appendChild(wrap);
    } else {
      tab.className = 'mwi-tab mwi-tab-fallback';
      tab.textContent = '攒钱';
    }
    tab.dataset.mwiTab = '1';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    tab.setAttribute('aria-pressed', 'false');
    return tab;
  }

  const FALLBACK_TAB = {
    normal: {
      background: '#2a3550', color: '#d8dce8', border: '1px solid #3f4a66',
      borderRadius: '4px 4px 0 0', boxShadow: 'none', padding: '8px 12px',
      minHeight: '36px', minWidth: 'auto', height: 'auto', margin: '0', flex: '0 0 auto', alignSelf: 'auto',
      fontFamily: 'inherit', fontSize: '13px', fontWeight: '500', lineHeight: '1.4',
      letterSpacing: 'normal', textTransform: 'none'
    },
    active: {
      background: '#2f6fe4', color: '#ffffff', border: '1px solid #2f6fe4',
      borderRadius: '4px 4px 0 0', boxShadow: 'none', padding: '8px 12px',
      minHeight: '36px', minWidth: 'auto', height: 'auto', margin: '0', flex: '0 0 auto', alignSelf: 'auto',
      fontFamily: 'inherit', fontSize: '13px', fontWeight: '500', lineHeight: '1.4',
      letterSpacing: 'normal', textTransform: 'none'
    }
  };

  function readTabStyle(el) {
    const cs = pageWin.getComputedStyle(el);
    return {
      background: cs.background,
      color: cs.color,
      border: cs.border,
      borderRadius: cs.borderRadius,
      boxShadow: cs.boxShadow,
      padding: cs.padding,
      minHeight: cs.minHeight,
      minWidth: cs.minWidth,
      height: cs.height,
      margin: cs.margin,
      flex: cs.flex,
      alignSelf: cs.alignSelf,
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      letterSpacing: cs.letterSpacing,
      textTransform: cs.textTransform
    };
  }

  function isTransparentBg(bg) {
    if (!bg) return true;
    if (bg === 'transparent') return true;
    return /rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(bg);
  }

  function captureTabStyle(list) {
    if (rt.tabStyle) return;
    const tabs = list.querySelectorAll('[role="tab"]');
    let normal = null;
    let active = null;
    for (let i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute('aria-selected') === 'true') active = tabs[i];
      else if (!normal) normal = tabs[i];
    }
    if (!normal) normal = tabs[0];
    if (!normal) { rt.tabStyle = FALLBACK_TAB; return; }
    if (!active) active = normal;

    const n = readTabStyle(normal);
    const a = readTabStyle(active);
    if (isTransparentBg(n.background)) {
      n.background = FALLBACK_TAB.normal.background;
      if (!n.border || n.border.indexOf('none') !== -1) n.border = FALLBACK_TAB.normal.border;
      if (!n.color || n.color === 'rgba(0, 0, 0, 0)') n.color = FALLBACK_TAB.normal.color;
      if (!n.borderRadius || n.borderRadius === '0px') n.borderRadius = FALLBACK_TAB.normal.borderRadius;
      if (!n.padding || n.padding === '0px') n.padding = FALLBACK_TAB.normal.padding;
      if (!n.minHeight || n.minHeight === '0px') n.minHeight = FALLBACK_TAB.normal.minHeight;
      if (!n.fontSize || n.fontSize === '0px') n.fontSize = FALLBACK_TAB.normal.fontSize;
    }
    if (isTransparentBg(a.background)) {
      a.background = FALLBACK_TAB.active.background;
      a.color = FALLBACK_TAB.active.color;
      if (!a.border || a.border.indexOf('none') !== -1) a.border = FALLBACK_TAB.active.border;
      if (!a.borderRadius || a.borderRadius === '0px') a.borderRadius = FALLBACK_TAB.active.borderRadius;
      if (!a.padding || a.padding === '0px') a.padding = FALLBACK_TAB.active.padding;
      if (!a.minHeight || a.minHeight === '0px') a.minHeight = FALLBACK_TAB.active.minHeight;
      if (!a.fontSize || a.fontSize === '0px') a.fontSize = FALLBACK_TAB.active.fontSize;
    }
    // 游戏选中页签的字体/尺寸可能比普通页签大；攒钱页签统一使用普通页签的排版。
    const metricKeys = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing',
      'textTransform', 'padding', 'minHeight', 'minWidth', 'height', 'margin', 'flex', 'alignSelf', 'borderRadius'];
    for (let i = 0; i < metricKeys.length; i++) {
      const k = metricKeys[i];
      if (n[k]) a[k] = n[k];
    }
    rt.tabStyle = { normal: n, active: a };
  }

  function applyTabStyle(tab, s) {
    if (!tab || !s) return;
    if (s.background) tab.style.background = s.background;
    if (s.color) tab.style.color = s.color;
    if (s.border) tab.style.border = s.border;
    if (s.borderRadius) tab.style.borderRadius = s.borderRadius;
    if (s.boxShadow) tab.style.boxShadow = s.boxShadow;
    if (s.padding) tab.style.padding = s.padding;
    if (s.minHeight) tab.style.minHeight = s.minHeight;
    if (s.minWidth) tab.style.minWidth = s.minWidth;
    if (s.height) tab.style.height = s.height;
    if (s.margin) tab.style.margin = s.margin;
    if (s.flex) tab.style.flex = s.flex;
    if (s.alignSelf) tab.style.alignSelf = s.alignSelf;
    if (s.fontFamily) tab.style.fontFamily = s.fontFamily;
    if (s.fontSize) tab.style.fontSize = s.fontSize;
    if (s.fontWeight) tab.style.fontWeight = s.fontWeight;
    if (s.lineHeight) tab.style.lineHeight = s.lineHeight;
    if (s.letterSpacing) tab.style.letterSpacing = s.letterSpacing;
    if (s.textTransform) tab.style.textTransform = s.textTransform;
  }

  function findTabAnchor(list) {
    const tabs = list.querySelectorAll('[role="tab"]');
    let house = null;
    for (let i = 0; i < tabs.length; i++) {
      const txt = (tabs[i].textContent || '').replace(/\s+/g, '');
      if (txt.indexOf('配装') !== -1 || txt.indexOf('Loadout') !== -1) return tabs[i];
      if (!house && (txt.indexOf('房屋') !== -1 || txt.indexOf('House') !== -1)) house = tabs[i];
    }
    return house;
  }

  function placeOwnTab(list, tab) {
    if (!tab) return;
    // 已经挂到页签栏就不要再挪动：否则会和 MWITools 等插在「配装」后面的插件抢位置，
    // 触发它们的 MutationObserver 频繁重挂（并且每秒改 DOM 也很浪费）。
    if (tab.parentElement === list) return;
    const tabs = list.querySelectorAll('[role="tab"]');
    let last = null;
    for (let i = 0; i < tabs.length; i++) if (tabs[i] !== tab) last = tabs[i];
    if (last && last.parentElement === list) list.insertBefore(tab, last.nextSibling);
    else list.appendChild(tab);
  }

  function mountAll() {
    const list = findTablist();
    if (!list) return false;
    captureTabStyle(list);

    if (rt.tab && rt.tablist !== list) {
      if (rt.tab.parentElement) rt.tab.parentElement.removeChild(rt.tab);
      rt.tab = null;
    }

    const st = rt.tabStyle || FALLBACK_TAB;
    if (!rt.tab || !list.contains(rt.tab)) {
      const tab = makeTab(list);
      applyTabStyle(tab, st.normal);
      placeOwnTab(list, tab);
      rt.tab = tab;
    } else {
      placeOwnTab(list, rt.tab);
      applyTabStyle(rt.tab, (rt.overlay && rt.overlay.style.display !== 'none') ? st.active : st.normal);
    }
    rt.tablist = list;

    if (rt.fixed && rt.overlay) {
      if (rt.overlay.parentElement) rt.overlay.parentElement.removeChild(rt.overlay);
      rt.overlay = null;
      rt.fixed = false;
    }

    if (!rt.overlay || !document.body.contains(rt.overlay)) {
      if (rt.overlay && rt.overlay.parentElement) rt.overlay.parentElement.removeChild(rt.overlay);
      const ov = document.createElement('div');
      ov.className = 'mwi-savings-overlay';
      ov.style.display = 'none';
      document.body.appendChild(ov);
      rt.overlay = ov;
      rt.host = findHost(list);
      rt.fixed = false;
      bindOverlay(ov);
    }

    if (!rt.boundLists.has(list)) {
      rt.boundLists.add(list);
      list.addEventListener('click', function (e) {
        const target = e.target;
        if (!target || !target.closest) return;
        const own = target.closest('.mwi-tab');
        if (own === rt.tab) return;
        hideOwnTab();
      }, true);
    }

    render();
    return true;
  }

  function showOwnTab() {
    if (!rt.tab || !rt.overlay) return;
    const list = rt.tablist || findTablist();
    if (list) {
      const current = list.querySelector('[role="tab"][aria-selected="true"]');
      if (current && current !== rt.tab) {
        const ctrl = current.getAttribute('aria-controls');
        if (ctrl) {
          const ctrlPanel = document.getElementById(ctrl);
          // 只把真正的游戏 tabpanel 当作定位参考，避免把别的插件面板当成游戏面板
          if (ctrlPanel && (ctrlPanel.getAttribute('role') === 'tabpanel' ||
              /TabPanel|tabPanel/.test(ctrlPanel.className || ''))) rt.panelId = ctrl;
        }
      }
      const tabs = list.querySelectorAll('[role="tab"]');
      for (let i = 0; i < tabs.length; i++) {
        if (tabs[i] === rt.tab || isForeignTab(tabs[i])) continue;
        tabs[i].classList.remove('Mui-selected');
        tabs[i].setAttribute('aria-selected', 'false');
      }
    }
    rt.tab.classList.add('active');
    rt.tab.setAttribute('aria-pressed', 'true');
    applyTabStyle(rt.tab, (rt.tabStyle || FALLBACK_TAB).active);
    if (!rt.fixed) positionOverlay();
    rt.overlay.style.display = 'block';
    render();
  }

  function hideOwnTab() {
    if (rt.tab) {
      rt.tab.classList.remove('active');
      rt.tab.setAttribute('aria-pressed', 'false');
      applyTabStyle(rt.tab, (rt.tabStyle || FALLBACK_TAB).normal);
    }
    if (rt.overlay) rt.overlay.style.display = 'none';
  }

  function positionOverlay() {
    if (!rt.overlay || rt.fixed) return;
    const list = rt.tablist || findTablist();
    if (!list) return;
    const host = findHost(list);
    rt.host = host;

    let panel = rt.panelId ? document.getElementById(rt.panelId) : null;
    if (!panel && host) panel = host.querySelector('[role="tabpanel"]');

    let r = panel ? panel.getBoundingClientRect() : null;
    if (!r || r.width < 100 || r.height < 80) {
      const lr = list.getBoundingClientRect();
      const hr = host ? host.getBoundingClientRect() : lr;
      r = {
        left: lr.left,
        top: lr.bottom,
        width: Math.max(lr.width, hr.width),
        height: Math.max(200, hr.bottom - lr.bottom)
      };
    }

    const left = Math.max(8, Math.min(r.left, pageWin.innerWidth - 240));
    const top = Math.max(8, Math.min(r.top, pageWin.innerHeight - 120));
    const width = Math.max(240, Math.min(r.width, pageWin.innerWidth - left - 8));
    const viewportH = pageWin.visualViewport ? pageWin.visualViewport.height : pageWin.innerHeight;
    // 不跟随游戏 tabpanel 的短高度，铺满页签下方可用视口，避免内容被底部库存栏截断。
    const height = Math.max(180, viewportH - top - 8);

    rt.overlay.style.left = left + 'px';
    rt.overlay.style.top = top + 'px';
    rt.overlay.style.width = width + 'px';
    rt.overlay.style.height = height + 'px';
  }

  function mountFab() {
    if (rt.fab) return;
    const btn = document.createElement('button');
    btn.className = 'mwi-fab';
    btn.textContent = '攒钱';
    btn.addEventListener('click', function () {
      if (!rt.overlay) {
        const ov = document.createElement('div');
        ov.className = 'mwi-savings-overlay';
        ov.style.cssText = 'position:fixed;left:32px;right:32px;top:70px;bottom:32px;display:block;z-index:100;';
        document.body.appendChild(ov);
        rt.overlay = ov;
        rt.fixed = true;
        bindOverlay(ov);
        render();
      } else {
        const show = rt.overlay.style.display === 'none';
        rt.overlay.style.display = show ? 'block' : 'none';
        if (show) render();
      }
    });
    document.body.appendChild(btn);
    rt.fab = btn;
  }

  function ensureUI() {
    const list = findTablist();
    if (!list) {
      if (rt.overlay && rt.overlay.style.display !== 'none') hideOwnTab();
      if (rt.overlay && rt.fab) { rt.fab.remove(); rt.fab = null; }
      if (!rt.overlay && Date.now() - rt.startedAt > 8000) mountFab();
      return;
    }
    if (rt.fab) { rt.fab.remove(); rt.fab = null; }

    if (!rt.tab || !list.contains(rt.tab)) {
      mountAll();
      return;
    }
    if (!rt.overlay || !document.body.contains(rt.overlay)) {
      mountAll();
      return;
    }
    placeOwnTab(list, rt.tab);
    if (rt.overlay.style.display !== 'none') {
      if (!rt.tab.classList.contains('active')) {
        const tabs = list.querySelectorAll('[role="tab"]');
        for (let i = 0; i < tabs.length; i++) {
          if (tabs[i] === rt.tab || isForeignTab(tabs[i])) continue;
          tabs[i].classList.remove('Mui-selected');
          tabs[i].setAttribute('aria-selected', 'false');
        }
        rt.tab.classList.add('active');
        rt.tab.setAttribute('aria-pressed', 'true');
        applyTabStyle(rt.tab, (rt.tabStyle || FALLBACK_TAB).active);
      }
      if (!rt.fixed) positionOverlay();
    }
  }

  /* ---------------------------- 样式 ---------------------------- */

  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    const css = `
      .mwi-savings-overlay {
        position: fixed; display: none; z-index: 100; overflow: auto;
        box-sizing: border-box;
        background: var(--color-background-game, #131419);
        color: #e8e8f2;
        font-family: inherit; font-size: 13px; border: 1px solid var(--color-midnight-400, #323450);
      }
      .mwi-tab { cursor: pointer; text-decoration: none; }
      .mwi-tab-fallback {
        display: inline-flex; align-items: center; justify-content: center;
        align-self: stretch; box-sizing: border-box;
        white-space: nowrap; cursor: pointer; text-decoration: none;
        padding: 8px 12px; min-height: 36px;
        border: 1px solid var(--color-midnight-400, #323450); border-radius: 4px 4px 0 0;
        background: var(--color-midnight-700, #20212f); color: #d8dce8;
        font-family: inherit; font-size: 13px; font-weight: 500; line-height: 1.4;
      }
      .mwi-tab-fallback:hover { filter: brightness(1.08); }
      .mwi-tab-fallback.active { background: #2f6fe4; border-color: #2f6fe4; color: #fff; }
      .mwi-wrap { padding: 10px 12px 24px; }
      .mwi-top { position: relative; display: flex; align-items: center; justify-content: center; margin-bottom: 8px; min-height: 24px; }
      .mwi-title { font-size: 16px; font-weight: 600; }
      .mwi-actions { position: absolute; right: 0; top: 0; display: flex; gap: 4px; }
      .mwi-left-actions { position: absolute; left: 0; top: 0; display: flex; gap: 4px; }
      .mwi-subtabs { display: flex; gap: 18px; margin-bottom: 10px; border-bottom: 1px solid var(--color-midnight-400, #323450); }
      .mwi-notice { margin: -2px 0 8px; color: #9fb4e0; font-size: 12px; }
      .mwi-subtab { background: transparent; border: 0; color: #9aa7c7; padding: 6px 2px; cursor: pointer; border-bottom: 2px solid transparent; font: inherit; font-size: 15px; width: auto; min-width: 0; }
      .mwi-subtab:hover { color: #cfe0ff; }
      .mwi-subtab.active { background: transparent; color: #6ee7e0; border-bottom-color: #6ee7e0; font-weight: 600; }
      .mwi-savings-overlay .mwi-btn {
        display: inline-flex; align-items: center; justify-content: center;
        flex: 0 0 auto !important;
        width: auto !important; min-width: 0 !important; max-width: none !important;
        height: auto !important; min-height: 0 !important;
        margin: 0 !important; padding: 3px 9px !important;
        border: 1px solid var(--color-midnight-400, #323450); border-radius: 4px;
        background: var(--color-midnight-600, #26273a); color: #dfe3ee;
        font: inherit; font-size: 12px !important; line-height: 1.3 !important;
        white-space: nowrap; cursor: pointer; text-transform: none;
        appearance: none; -webkit-appearance: none;
      }
      .mwi-savings-overlay .mwi-btn:hover { background: var(--color-midnight-500, #2c2e45); }
      .mwi-savings-overlay .mwi-btn.primary { background: #f5b800; border-color: #ffd45e; color: #1a1a1a; font-weight: 600; box-shadow: 0 0 0 1px rgba(255, 212, 94, .25), 0 0 8px rgba(245, 184, 0, .18); }
      .mwi-savings-overlay .mwi-btn.primary:hover { background: #ffc21a; }
      .mwi-savings-overlay .mwi-btn.danger { background: #4a2a32; border-color: #6d3a45; color: #ffb0b0; }
      .mwi-savings-overlay .mwi-btn:disabled { opacity: .5; cursor: default; }
      .mwi-savings-overlay .mwi-btn.mwi-del { padding: 0 5px !important; }
      .mwi-add { background: var(--color-midnight-700, #20212f); border: 1px solid var(--color-midnight-400, #323450); border-radius: 4px; padding: 8px; margin-bottom: 8px; }
      .mwi-select { background: var(--color-midnight-800, #191a24); border: 1px solid var(--color-midnight-300, #393a5b); color: #e8e8f2; border-radius: 3px; padding: 3px 6px; font: inherit; font-size: 12px; }
      .mwi-field { display: inline-flex; align-items: center; gap: 6px; margin: 0 8px 6px 0; }
      .mwi-action-add { background: var(--color-midnight-700, #20212f); border: 1px solid var(--color-midnight-400, #323450); border-radius: 4px; padding: 8px; margin-bottom: 8px; }
      .mwi-action-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
      .mwi-action-form { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .mwi-action-combo { flex: 1 1 240px; min-width: 180px; }
      .mwi-action-combo .mwi-input { width: 100%; }
      .mwi-action-buttons { display: flex; gap: 6px; margin-left: auto; }
      .mwi-action-selected { flex: 1 1 100%; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 4px 6px; background: var(--color-midnight-800, #191a24); border-radius: 3px; }
      .mwi-action-card { border-bottom: 1px solid var(--color-midnight-400, #323450); padding: 5px 0; }
      .mwi-action-card:last-child { border-bottom: 0; }
      .mwi-action-row { display: flex; align-items: center; gap: 6px; }
      .mwi-action-main { flex: 1; min-width: 0; }
      .mwi-action-name { font-size: 13px; color: #dce6ff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .mwi-action-items { margin: 6px 0 2px 14px; }
      .mwi-all-tag { cursor: help; }
      .mwi-action-buttons .mwi-btn { white-space: nowrap; }
      .mwi-combo { position: relative; }
      .mwi-input { background: var(--color-midnight-800, #191a24); border: 1px solid var(--color-midnight-300, #393a5b); color: #e8e8f2; border-radius: 3px; padding: 3px 6px; font: inherit; font-size: 12px; }
      .mwi-input::placeholder { color: #6a6a80; }
      .mwi-results { position: absolute; left: 0; right: 0; top: 100%; z-index: 5; max-height: 260px; overflow: auto; background: var(--color-midnight-700, #20212f); border: 1px solid var(--color-midnight-300, #393a5b); border-radius: 0 0 4px 4px; }
      .mwi-result { display: flex; align-items: center; gap: 7px; padding: 4px 7px; cursor: pointer; font-size: 12px; }
      .mwi-result:hover { background: var(--color-midnight-500, #2c2e45); }
      .mwi-result.disabled { opacity: .45; cursor: not-allowed; filter: grayscale(1); }
      .mwi-result.disabled:hover { background: transparent; }
      .mwi-tag { display: inline-block; padding: 0 3px; margin-left: 2px; border: 1px solid #5e75a3; border-radius: 2px; font-size: 10px; line-height: 14px; color: #9fb4e0; }
      .mwi-tag.warn { border-color: #7a3030; color: #ffb0b0; }
      .mwi-sv-icon { width: 22px; height: 22px; flex: 0 0 22px; }
      .mwi-icon-link { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; flex: 0 0 22px; cursor: pointer; border-radius: 3px; }
      .mwi-icon-link:hover { background: var(--color-midnight-500, #2c2e45); filter: brightness(1.25); }
      .mwi-icon-ph { display: inline-block; width: 22px; height: 22px; line-height: 22px; text-align: center; background: var(--color-midnight-500, #2c2e45); border-radius: 3px; font-size: 11px; }
      .mwi-pending { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 7px; font-size: 12px; }
      .mwi-check { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
      .mwi-price { display: flex; justify-content: center; overflow: hidden; }
      .mwi-price-btn { display: block; width: 100%; max-width: 58px; height: 18px; margin: 0 auto; padding: 0 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 1px solid var(--color-midnight-400, #323450); border-radius: 3px; background: var(--color-midnight-600, #26273a); color: #cfe0ff; font-family: inherit; font-size: 11px; cursor: pointer; box-sizing: border-box; }
      .mwi-price-btn:hover { background: var(--color-midnight-500, #2c2e45); color: #ffe08a; }
      .mwi-price-input { width: 100%; max-width: 58px; height: 18px; margin: 0 auto; padding: 0 2px; font-size: 11px; -moz-appearance: textfield; appearance: textfield; box-sizing: border-box; }
      .mwi-price-input::-webkit-outer-spin-button,
      .mwi-price-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
      .mwi-enh-btn { display: block; width: 100%; max-width: 44px; height: 18px; margin: 0 auto; padding: 0 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 1px solid var(--color-midnight-400, #323450); border-radius: 3px; background: var(--color-midnight-600, #26273a); color: #9fe6b0; font-family: inherit; font-size: 11px; cursor: pointer; box-sizing: border-box; }
      .mwi-enh-btn:hover { background: var(--color-midnight-500, #2c2e45); color: #ffe08a; }
      .mwi-enh-input { width: 100%; max-width: 44px; height: 18px; margin: 0 auto; padding: 0 2px; font-size: 11px; -moz-appearance: textfield; appearance: textfield; box-sizing: border-box; }
      .mwi-enh-input::-webkit-outer-spin-button,
      .mwi-enh-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
      .mwi-enh-disabled { display: block; text-align: center; color: #5a6480; font-size: 11px; cursor: default; user-select: none; }
      .mwi-table { width: 100%; overflow-x: auto; }
      .mwi-tr { display: grid; align-items: center; gap: 4px; padding: 4px 0; border-bottom: 1px solid var(--color-midnight-400, #323450); min-width: 0; }
      .mwi-wish-tr { grid-template-columns: 46px 32px minmax(46px, .65fr) 52px minmax(60px, 1.15fr) minmax(60px, 1.15fr) minmax(52px, .85fr) minmax(60px, 1.1fr) 46px; }
      .mwi-swap-tr { grid-template-columns: 32px minmax(46px, .65fr) minmax(60px, 1.15fr) minmax(60px, 1.15fr) minmax(52px, .85fr) minmax(60px, 1.1fr) 46px; }
      .mwi-action-items .mwi-swap-tr { grid-template-columns: 32px 40px minmax(48px, 1fr) minmax(48px, 1fr) 52px minmax(56px, 1fr) 46px; }
      .mwi-th { color: #8f9ab3; font-size: 11px; padding: 2px 0; border-bottom: 1px solid var(--color-midnight-400, #323450); }
      .mwi-tr .num { text-align: right; white-space: nowrap; }
      .mwi-tr .mwi-qty { text-align: center; }
      .mwi-tr .mwi-price-head { text-align: center; }
      .mwi-item { display: flex; align-items: center; justify-content: center; gap: 5px; min-width: 0; overflow: hidden; }
      .mwi-item-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .mwi-op { text-align: right; }
      .mwi-prio { display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 2px; color: #8f9ab3; font-size: 11px; }
      .mwi-arrows { display: flex; flex-direction: row; gap: 0; }
      .mwi-savings-overlay .mwi-arrows .mwi-btn { width: 16px !important; min-width: 16px !important; padding: 0 !important; font-size: 10px !important; line-height: 13px !important; }
      .mwi-row { display: flex; align-items: center; gap: 7px; padding: 7px 0; border-bottom: 1px solid var(--color-midnight-400, #323450); }
      .mwi-row > .mwi-sv-icon { flex: 0 0 22px; }
      .mwi-row > .mwi-btn { flex: 0 0 auto; }
      .mwi-row .mwi-grow { flex: 1 1 auto; min-width: 0; }
      .mwi-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 1px; font-size: 13px; }
      .mwi-share-link { cursor: pointer; }
      .mwi-share-link:hover { color: #6ee7e0; text-decoration: underline; }
      .mwi-wish-name { cursor: pointer; }
      .mwi-wish-name:hover { filter: brightness(1.35); }
      .mwi-section { margin: 10px 0 2px; font-size: 12px; color: #8f9ab3; }
      .mwi-dim { color: #8f9ab3; font-size: 11px; line-height: 1.45; }
      .mwi-warn { color: #f0a0a0; margin: 6px 0 10px; line-height: 1.6; }
      .mwi-ok { color: #8fd08f; }
      .mwi-progress { height: 7px; background: var(--color-midnight-400, #323450); border-radius: 4px; overflow: hidden; margin: 4px 0; }
      .mwi-progress > i { display: block; height: 100%; background: linear-gradient(90deg, #c9973f, #ffd27a); }
      .mwi-cards { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
      .mwi-card { background: var(--color-midnight-700, #20212f); border: 1px solid var(--color-midnight-400, #323450); border-radius: 6px; padding: 7px 10px; min-width: 96px; }
      .mwi-card .k { color: #8f9ab3; font-size: 12px; }
      .mwi-card .v { font-size: 16px; font-weight: 600; margin-top: 2px; }
      .mwi-basis { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
      .mwi-daily { margin-top: 14px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .mwi-modal-mask { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; z-index: 10000; }
      .mwi-modal { background: var(--color-midnight-700, #20212f); border: 1px solid var(--color-midnight-300, #393a5b); border-radius: 8px; padding: 16px 18px; max-width: 380px; }
      .mwi-fab { position: fixed; right: 20px; bottom: 20px; z-index: 100; background: #5a4a1f; color: #ffe2a0; border: 1px solid #8a6a2a; border-radius: 20px; padding: 8px 14px; cursor: pointer; font: inherit; }
      @media (max-width: 700px) {
        .mwi-savings-overlay { font-size: 12px; }
        .mwi-cards { gap: 6px; }
        .mwi-card { min-width: 80px; }
      }
    `;
    const style = document.createElement('style');
    style.id = 'mwi-savings-style';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  /* ---------------------------- WebSocket ---------------------------- */

  // 判断某个元素是否属于「主页面导航」页签（库存/装备/技能…）。
  // 游戏内部的动作 sheet（如 烹饪 → 回蓝）也是 [role="tab"]，
  // 必须排除，否则点它们会把攒钱面板误收起并切回库存。
  function isMainNavTab(el) {
    if (!el) return false;
    const list = rt.tablist || findTablist();
    if (!list) return false;
    // 必须直接挂在主 tablist 下；动作 sheet 的 tab 嵌在面板内部，
    // 其祖先虽可能包含某个主 tab，但自身不是 tablist 的直接子级。
    let node = el;
    while (node) {
      if (node.parentElement === list) return true;   // 直达 tablist
      // 只向上走一层判断：若父级不是 tablist，说明是嵌套在面板里的子页签
      if (!node.parentElement || node.parentElement === document.body) return false;
      // 继续上溯一层，但若遇到「某个主 tab」就说明是它的后代 → 不是主 tab
      const parent = node.parentElement;
      if (parent !== list && list.contains(parent)) return false;
      node = parent;
    }
    return false;
  }

  // 别的插件（例如 MWITools 的「盈亏」页签）也挂在这一排页签里，我们不要动它们的状态
  function isForeignTab(el) {
    if (!el || el === rt.tab) return false;
    if (el.classList && el.classList.contains('mwi-tab')) return false;
    if (el.hasAttribute && el.hasAttribute('data-mwitools-character-tab')) return true;
    const id = el.id || '';
    if (/^mwitools-/i.test(id)) return true;
    const ctrl = el.getAttribute && el.getAttribute('aria-controls');
    if (ctrl) {
      if (ctrl.indexOf('mwitools-') !== -1) return true;
      try {
        const panel = document.getElementById(ctrl);
        if (panel && !(panel.getAttribute('role') === 'tabpanel' ||
            /TabPanel|tabPanel/.test(panel.className || ''))) return true;
      } catch (e) { /* ignore */ }
    }
    return false;
  }

  function onGlobalClick(e) {
    if (!rt.tab && !rt.overlay) return;
    const target = e.target;
    if (!target || !target.closest) return;

    const own = target.closest('.mwi-tab');
    if (own && own === rt.tab) {
      e.preventDefault();
      showOwnTab();
      return;
    }

    // 点击面板外部：不再无条件收起，只有「真正切换主页面」才收起。
    if (rt.overlay && rt.overlay.contains(target)) return;

    const tabLike = target.closest('[role="tab"], .MuiTab-root, .income-tab');
    if (tabLike && tabLike !== rt.tab) {
      if (isMainNavTab(tabLike)) {
        // 真正的页面切换：收起面板，并让游戏页签恢复选中态
        hideOwnTab();
        // 别的插件的页签状态由它们自己管理，不能替它们强制加选中态
        if (!isForeignTab(tabLike)) {
          setTimeout(function () {
            if (!tabLike.isConnected) return;
            if (!tabLike.classList.contains('Mui-selected') && !tabLike.classList.contains('selected')) {
              tabLike.classList.add('Mui-selected');
              tabLike.setAttribute('aria-selected', 'true');
            }
          }, 0);
        }
      } else {
        // 游戏内部子页签（动作 sheet 等）：什么都不做，让游戏自己处理点击，
        // 同时保持攒钱面板打开。注意不能 stopPropagation，
        // 否则会阻断游戏自身的 sheet 切换。
      }
      return;
    }

    // 其它区域点击：只处理「切换角色 / 退出登录」这类需要收起面板的按钮
    const btn = target.closest('button, a, [role="button"], [role="menuitem"], [role="option"]');
    if (btn && /切换角色|切换账号|角色选择|选择角色|更换角色|退出登录|登出|Switch Character|Change Character|Logout|Sign Out/i.test(btn.textContent || '')) {
      hideOwnTab();
    }
  }

  // WS 消息进入队列异步解析：新版 init_client_data 体积很大（且其它插件也会读 data），
  // 同步 parse 会阻塞游戏；同时去掉过小的 8MB 上限，避免新版本数据被整包丢弃。
  const wsPending = [];
  let wsDrainTimer = null;
  function enqueueWsRaw(raw) {
    wsPending.push(raw);
    if (wsDrainTimer) return;
    wsDrainTimer = setTimeout(drainWsQueue, 0);
  }
  function drainWsQueue() {
    wsDrainTimer = null;
    const raw = wsPending.shift();
    if (!raw) return;
    try { onWs(JSON.parse(raw)); } catch (e) { /* ignore */ }
    if (wsPending.length) wsDrainTimer = setTimeout(drainWsQueue, 0);
  }

  function hookWS() {
    const proto = pageWin.MessageEvent && pageWin.MessageEvent.prototype;
    if (!proto) return;
    const desc = Object.getOwnPropertyDescriptor(proto, 'data');
    if (!desc || !desc.get || desc.configurable === false) {
      console.warn('[攒钱] 无法拦截 WebSocket 消息');
      return;
    }
    const orig = desc.get;
    const delivered = new WeakSet();
    const next = {
      configurable: true,
      enumerable: desc.enumerable,
      get: function () {
        const raw = orig.call(this);
        try {
          // 和其他插件（MWITools 等）同时钩住 getter 时，同一个事件只处理一次
          if (delivered.has(this)) return raw;
          delivered.add(this);
          const ws = this.currentTarget || this.target;
          if (ws && typeof ws.url === 'string' && /\/ws(\?|$)/.test(ws.url) && typeof raw === 'string' && raw.length < 64e6) {
            if (raw.indexOf('init_client_data') !== -1 ||
                raw.indexOf('init_character_data') !== -1 ||
                raw.indexOf('characterItems') !== -1 ||
                raw.indexOf('CharacterItems') !== -1 ||
                raw.indexOf('items_updated') !== -1 ||
                raw.indexOf('MarketListing') !== -1 ||
                raw.indexOf('market_listings_updated') !== -1 ||
                raw.indexOf('market_item_order_books_updated') !== -1 ||
                raw.indexOf('marketItemOrderBooks') !== -1) {
              enqueueWsRaw(raw);
            }
          }
        } catch (e) { /* 绝不影响游戏 */ }
        return raw;
      }
    };
    if (desc.set) next.set = desc.set;
    try {
      Object.defineProperty(proto, 'data', next);
    } catch (e) {
      console.warn('[攒钱] 无法拦截 WebSocket 消息', e);
    }
  }

  /* ---------------------------- WS 数据合并 ---------------------------- */

  // 物品唯一键：优先 id，退回 hash，最后退回三元组（兼容老版本不��� id 的情况）
  function itemKeyOf(it) {
    if (!it) return '';
    if (it.id != null) return 'id:' + it.id;
    if (it.hash) return 'hash:' + it.hash;
    return 'k:' + (it.itemHrid || '') + '|' + (it.itemLocationHrid || '') + '|' + (it.enhancementLevel || 0);
  }

  /**
   * 合并物品增量。实测 WS 字段含 id / hash，所以用 id 精确匹配，
   * count === 0 时直接删除，与 mwitools 的做法一致。
   */
  function mergeItemList(updates) {
    if (!Array.isArray(updates) || !updates.length) return;
    if (!rt.inventoryWs) rt.inventoryWs = [];
    const list = rt.inventoryWs;
    const index = Object.create(null);
    for (let i = 0; i < list.length; i++) index[itemKeyOf(list[i])] = i;

    let changed = false;
    for (let i = 0; i < updates.length; i++) {
      const it = updates[i];
      if (!it || !it.itemHrid) continue;
      const k = itemKeyOf(it);
      const idx = index[k];
      const count = Number(it.count || 0);
      if (count <= 0) {
        if (idx !== undefined && list[idx]) {
          list.splice(idx, 1);
          delete index[k];
          // 删除后后续下标全部失效，重建索引
          for (const key in index) if (index[key] > idx) index[key]--;
          changed = true;
        }
        continue;
      }
      if (idx !== undefined && list[idx]) {
        list[idx] = it;
      } else {
        index[k] = list.length;
        list.push(it);
      }
      changed = true;
    }
    if (changed) rt.inventoryAt = Date.now();
  }

  // 挂单状态判定：实测 status 是字符串 '/market_listing_status/active'
  function isListingActive(l) {
    if (!l) return false;
    const s = String(l.status || '').toLowerCase();
    if (s) return s.indexOf('active') !== -1;
    // 没有 status 时退回数量判断
    return (Number(l.orderQuantity) - Number(l.filledQuantity || 0)) > 0;
  }

  /**
   * 合并挂单增量。实测字段含 id / status / orderQuantity / filledQuantity。
   * 非 active 的挂单直接移除。
   *
   * 刻意忽略的字段（需求已确认）：
   *  - coinsAvailable：收购单冻结的资金，不属于可用金币
   *  - unclaimedCoinCount / unclaimedItemCount：已成交待领取，本项目不计入
   */
  function mergeListingList(updates) {
    if (!Array.isArray(updates) || !updates.length) return;
    if (!rt.listingsWs) rt.listingsWs = [];
    const list = rt.listingsWs;
    const index = Object.create(null);
    for (let i = 0; i < list.length; i++) index[String(list[i] && list[i].id)] = i;

    let changed = false;
    for (let i = 0; i < updates.length; i++) {
      const l = updates[i];
      if (!l || !l.itemHrid) continue;
      const k = String(l.id);
      const idx = index[k];
      if (!isListingActive(l)) {
        if (idx !== undefined && list[idx]) {
          list.splice(idx, 1);
          delete index[k];
          for (const key in index) if (index[key] > idx) index[key]--;
          changed = true;
        }
        continue;
      }
      if (idx !== undefined && list[idx]) list[idx] = l;
      else { index[k] = list.length; list.push(l); }
      changed = true;
    }
    if (changed) rt.inventoryAt = Date.now();
  }

  /**
   * 从库存 Coin 条目取金币。
   * 实测：金币就是 /item_locations/inventory 下 /items/coin 的 count，
   * 不需要探测 character.coins 等字段。
   */
  function goldFromItems(items) {
    let sum = 0;
    let found = false;
    for (let i = 0; i < (items || []).length; i++) {
      const it = items[i];
      if (!it) continue;
      const hrid = it.itemHrid || it.hrid;
      if (hrid !== '/items/coin') continue;
      const loc = it.itemLocationHrid || it.locationHrid || it.itemLocation || it.location || INV_LOC;
      if (String(loc).indexOf('/item_locations/inventory') !== 0) continue;
      const q = Number(it.count != null ? it.count : it.quantity);
      if (!isFinite(q)) continue;
      sum += q;
      found = true;
    }
    return found ? sum : null;
  }

  /* ---------------------------- 诊断 ---------------------------- */

  function onWs(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (obj.itemDetailMap) {
      rt.catalog = buildCatalog(obj.itemDetailMap);
      rt.catalogSource = 'ws';
      if (obj.actionDetailMap) rt.clientData = obj;
      // WS 的 init_client_data 也带 actionDetailMap 等，可据此重建动作数据
      if (obj.actionDetailMap) {
        try { buildActionData(obj); } catch (e) { /* ignore */ }
        try { pruneActionOutputs(); } catch (e) { /* ignore */ }
      }
      if (needsNames()) loadNames(false);
      scheduleRender();
    }
    // 角色初始化/物品更新消息里自带完整库存快照，直接落盘，避免依赖游戏 state 结构。
    // 实测字段：{ id, characterID, itemLocationHrid, itemHrid, enhancementLevel, count, offlineCount, hash }
    const snapshot = Array.isArray(obj.characterItems) ? obj.characterItems
      : (Array.isArray(obj.endCharacterItems) ? obj.endCharacterItems : null);
    let characterId = null;
    if (obj.character) {
      if (obj.character.id != null) characterId = obj.character.id;
      else if (obj.character.characterID != null) characterId = obj.character.characterID;
    }
    if (characterId == null && obj.characterID != null) characterId = obj.characterID;
    if (characterId == null && snapshot && snapshot[0] && snapshot[0].characterID != null) {
      characterId = snapshot[0].characterID;
    }
    if (obj.type === 'init_character_data' && characterId != null) {
      if (rt.characterID != null && String(rt.characterID) !== String(characterId)) onCharacterSwitch();
      rt.characterID = characterId;
      // init_character_data 是全量快照：先清空，避免断线重连后残留已消耗/已卖出的旧物品
      if (snapshot) rt.inventoryWs = [];
      // 官方客户端把缺省的 myMarketListings 当作空列表，这里同样清空
      rt.listingsWs = [];
    }
    if (snapshot && snapshot.length) {
      try { mergeItemList(snapshot); } catch (e) { /* ignore */ }
      // init_character_data 直接落一份库存，不等 180ms 防抖刷新，
      // 这样刚打开游戏或重连后马上搜索新物品也能命中。
      if (obj.type === 'init_character_data' || !rt.inventory.length) {
        try { applyInventorySnapshot(rt.inventoryWs); } catch (e) { /* ignore */ }
      }
    } else if (obj.type === 'init_character_data' && Array.isArray(obj.characterItems)) {
      // 全量快照明确为空（所有物品都已用完/卖出）
      try { setInventory([]); } catch (e) { /* ignore */ }
    }
    // 市场挂单。实测字段：{ id, status:'/market_listing_status/active', isSell,
    // orderQuantity, filledQuantity, price }
    // coinsAvailable（冻结资金）与 unclaimed*（待领取）按需求刻意不计入。
    const listingSnap = Array.isArray(obj.myMarketListings) ? obj.myMarketListings
      : (Array.isArray(obj.endMarketListings) ? obj.endMarketListings : null);
    if (listingSnap && listingSnap.length) {
      try { mergeListingList(listingSnap); } catch (e) { /* ignore */ }
    }
    if (obj.type === 'init_character_data' ||
        obj.type === 'market_listings_updated' ||
        obj.type === 'items_updated' ||
        obj.myMarketListingMap ||
        obj.myMarketListings ||
        listingSnap ||
        snapshot) {
      scheduleInventoryRefresh();
    }
    if (obj.marketItemOrderBooks) {
      applyOrderBook(obj.marketItemOrderBooks);
    }
  }

  /* ---------------------------- 启动 ---------------------------- */

  function boot() {
    injectStyle();
    saveState();
    startLocaleRetry();
    setTimeout(initCatalog, 50);
    setTimeout(function () {
      if (!rt.names && needsNames()) loadNames(false);
    }, 1500);
    setTimeout(function () {
      refreshInventory(true);
    }, 3000);
    setTimeout(function () {
      refreshInventory(true);
    }, 8000);
    ensureMarket(false);
    setInterval(checkClientDataChanged, 2000);
    // 兜底轮询：即便漏掉某条 WS 消息或刷新被防抖吞掉，也能从已有实时快照恢复库存。
    setInterval(function () {
      if (!rt.inventoryWs || !rt.inventoryWs.length) return;
      if (isOverlayEditing()) return;
      refreshInventory(true);
    }, 10000);
    ensureUI();
    setInterval(ensureUI, 1000);
    setInterval(function () {
      if (!rt.overlay || rt.overlay.style.display === 'none') return;
      if (document.getElementById('mwi-savings') && document.body.contains(rt.overlay)) return;
      if (!findTablist()) {
        hideOwnTab();
        if (rt.fab) { rt.fab.remove(); rt.fab = null; }
      }
    }, 1000);
    pageWin.addEventListener('resize', function () {
      if (rt.overlay && rt.overlay.style.display !== 'none' && !rt.fixed) positionOverlay();
    });
    pageWin.addEventListener('storage', function (e) {
      if (e.key === KEY) {
        state = loadState();
        render();
      }
    });
    document.addEventListener('click', function (e) {
      if (!rt.overlay) return;
      if (e.target.closest && e.target.closest('.mwi-combo')) return;
      const boxes = rt.overlay.querySelectorAll('.mwi-results');
      for (let i = 0; i < boxes.length; i++) boxes[i].hidden = true;
    });
  }

  hookWS();
  pageWin.addEventListener('click', onGlobalClick, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // 诊断：控制台执行 __mwiSavings.diag() 可查看数据来源与数量
  function diag() {
    const states = [
      ['mwi.game', pageWin.mwi && pageWin.mwi.game && pageWin.mwi.game.state],
      ['game', pageWin.game && pageWin.game.state],
      ['__game', pageWin.__game && pageWin.__game.state]
    ];
    const result = {
      inventoryWs: (rt.inventoryWs || []).length,
      listingsWs: (rt.listingsWs || []).length,
      inventorySource: rt.inventorySource || '',
      inventoryStale: !!rt.inventoryStale,
      inventoryStaleAt: rt.inventoryStaleAt || 0,
      gold: rt.gold || 0,
      goldSource: rt.goldSource || '',
      catalogSource: rt.catalogSource || '',
      catalogSize: rt.catalog ? Object.keys(rt.catalog).length : 0,
      hasClientData: !!rt.clientData,
      clientRawLength: String(rt.clientRaw || '').length,
      hasLocaleNames: !!rt.localeNames,
      localeIsZh: !!rt.localeIsZh,
      states: []
    };
    for (let i = 0; i < states.length; i++) {
      const name = states[i][0];
      const st = states[i][1];
      if (!st) { result.states.push({ name: name, exists: false }); continue; }
      const raw = st.myMarketListingMap;
      const listings = readMyMarketListings(st);
      const items = readStateItems(st);
      // 检查同一物品是否同时出现在库存与挂单两处（方案 A 之后应只在挂单里）
      const dup = {};
      const inMarket = {};
      for (let j = 0; j < items.length; j++) {
        const it = items[j];
        const key = (it.itemHrid || '') + '|' + (it.enhancementLevel || 0);
        if ((it.itemLocationHrid || '').indexOf('/item_locations/market') === 0) inMarket[key] = true;
      }
      for (let j = 0; j < items.length; j++) {
        const it = items[j];
        const key = (it.itemHrid || '') + '|' + (it.enhancementLevel || 0);
        const isMarket = (it.itemLocationHrid || '').indexOf('/item_locations/market') === 0;
        if (!isMarket && inMarket[key]) dup[key] = true;
      }
      result.states.push({
        name: name,
        exists: true,
        hasMap: !!raw,
        mapKind: raw ? (typeof raw.forEach === 'function' ? 'Map' : (Array.isArray(raw) ? 'Array' : 'Object')) : '-',
        mapSize: raw && typeof raw.size === 'number' ? raw.size : (raw ? Object.keys(raw).length : 0),
        parsedListings: listings.length,
        parsedQty: listings.reduce(function (n, x) { return n + x.count; }, 0),
        inventoryItems: items.length,
        marketItems: items.filter(function (x) {
          return (x.itemLocationHrid || '').indexOf('/item_locations/market') === 0;
        }).length,
        duplicateInInventoryAndMarket: Object.keys(dup)
      });
    }
    const inv = rt.inventory || [];
    result.inventory = {
      total: inv.length,
      inv: inv.filter(function (x) { return x.loc === INV_LOC; }).length,
      market: inv.filter(function (x) { return (x.loc || '').indexOf('/item_locations/market') === 0; }).length,
      marketQty: inv.filter(function (x) { return (x.loc || '').indexOf('/item_locations/market') === 0; })
        .reduce(function (n, x) { return n + x.qty; }, 0)
    };
    result.newItems = ['/items/basic_talisman_core', '/items/advanced_talisman_core', '/items/expert_talisman_core']
      .map(function (hrid) {
        const wsRows = (rt.inventoryWs || []).filter(function (x) { return x && x.itemHrid === hrid; });
        const invRows = inv.filter(function (x) { return x && x.hrid === hrid; });
        const sum = function (arr, field) { return arr.reduce(function (n, x) { return n + (Number(x[field]) || 0); }, 0); };
        return {
          hrid: hrid,
          name: zhName(hrid) || hrid,
          inCatalog: !!(rt.catalog && rt.catalog[hrid]),
          inWs: wsRows.length > 0,
          wsQty: sum(wsRows, 'count'),
          inInventory: invRows.length > 0,
          invQty: sum(invRows, 'qty')
        };
      });
    console.log('[攒钱] 诊断', result);
    return result;
  }

  const api = {
    get state() { return state; },
    rt: rt,
    render: render,
    evaluate: evaluate,
    diag: diag,
    diagMarket: diagMarket,
    gotoMarket: gotoMarket
  };
  pageWin.__mwiSavings = api;
  try { window.__mwiSavings = api; } catch (e) { /* ignore */ }
})();
