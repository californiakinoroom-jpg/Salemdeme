/**
 * Наполнение базы: администратор + каталог из старого сайта (146 позиций).
 * Запуск: npm run db:seed
 * Идемпотентно — повторный запуск обновляет, а не дублирует.
 */
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import "dotenv/config";

// Сид льёт много строк подряд — идём напрямую, минуя transaction pooler,
// если задан DIRECT_URL.
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL не задан. Скопируйте .env.example в .env");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

type SeedProduct = {
  name: string;
  price: number;
  emoji: string;
  description?: string;
  unit?: string;
  badge?: string;
};

type SeedCategory = {
  slug: string;
  name: string;
  emoji: string;
  products: SeedProduct[];
};

const CATALOG: SeedCategory[] = [
  {
    slug: "soups",
    name: "Горячие супы",
    emoji: "🍲",
    products: [
      { name: "Шорпа говяжий", price: 2400, emoji: "🥣", description: "Наваристый суп из говядины" },
      { name: "Шорпа из баранины", price: 2290, emoji: "🐑", description: "Ароматная шорпа из баранины" },
      { name: "Суп с фрикадельками", price: 2090, emoji: "🍖", description: "Суп с мясными фрикадельками" },
      { name: "Пельмени", price: 2090, emoji: "🥟", description: "Домашние пельмени в бульоне" },
      { name: "Борщ", price: 2090, emoji: "🍅", description: "Классический борщ со сметаной" },
      { name: "Манпар", price: 1890, emoji: "🍜", description: "Традиционный казахский манпар" },
      { name: "Лагман по-домашнему", price: 2390, emoji: "🍝", description: "Наваристый домашний лагман" },
      { name: "Кеспе из курицы", price: 1900, emoji: "🐔", description: "Куриный суп с домашней лапшой" },
      { name: "Уха", price: 2100, emoji: "🐟", description: "Рыбный суп из свежей рыбы" },
      { name: "Чечевичный суп", price: 1900, emoji: "🍲", description: "Густой суп из чечевицы" },
      { name: "Рамен говяжий", price: 2390, emoji: "🍜", description: "Рамен с говядиной и яйцом" },
      { name: "Рамен куриный", price: 2290, emoji: "🍜", description: "Рамен с нежной курицей" },
    ],
  },
  {
    slug: "main",
    name: "Горячие блюда",
    emoji: "🥘",
    products: [
      { name: "Бешбармак с сорпа", price: 2800, emoji: "🍖", description: "Национальное блюдо с бульоном", badge: "Хит" },
      { name: "Казан кебаб говяжий", price: 2700, emoji: "🥘", description: "Мясо в казане с овощами" },
      { name: "Казан кебаб из баранины", price: 2600, emoji: "🐑", description: "Баранина в казане" },
      { name: "Плов ханский", price: 1800, emoji: "🍛", description: "Ароматный плов по-хански" },
      { name: "Манты паровые", price: 2300, emoji: "🥟", description: "Большие манты на пару" },
      { name: "Сазан с картофелем", price: 2490, emoji: "🐟", description: "Рыба с гарниром" },
      { name: "Жареный лагман", price: 2200, emoji: "🍝", description: "Лагман обжаренный на огне" },
      { name: "Гуйру лагман", price: 2150, emoji: "🍝", description: "Тянутая лапша с мясом" },
      { name: "Фри с мясом", price: 2300, emoji: "🍟", description: "Картофель фри с мясом" },
      { name: "Бефстроганов с пюре", price: 2300, emoji: "🥩", description: "Классический бефстроганов" },
      { name: "Паста болоньезе", price: 2200, emoji: "🍝", description: "Итальянская паста с соусом" },
      { name: "Мясо по-тайски", price: 2190, emoji: "🌶️", description: "Пикантное мясо в соусе" },
      { name: "Паста Альфредо с курицей", price: 2490, emoji: "🧀", description: "Сливочная паста с курицей" },
      { name: "Курица гриль", price: 2790, emoji: "🍗", description: "Целая курица на гриле", badge: "Хит" },
      { name: "Нарын", price: 2550, emoji: "🍖", description: "Тонко нарезанное мясо с тестом" },
    ],
  },
  {
    slug: "company",
    name: "На компанию",
    emoji: "🎉",
    products: [
      { name: "Манты ассорти 30 шт", price: 14100, emoji: "🥟", description: "Большой набор мантов ассорти", badge: "Компания" },
      { name: "Бешбармак 2 астау", price: 16800, emoji: "🍖", description: "Бешбармак на большую компанию", badge: "Компания" },
      { name: "Сирне из баранины", price: 15300, emoji: "🐑", description: "Традиционное блюдо из баранины", badge: "Компания" },
      { name: "Шах плов", price: 16300, emoji: "🍛", description: "Праздничный плов в тесте", badge: "Компания" },
      { name: "Плов с люля (4 перс.)", price: 12500, emoji: "🎁", description: "В подарок напиток 1 л", badge: "Подарок" },
      { name: "Манты с шашлыками (6 перс.)", price: 15600, emoji: "🎁", description: "В подарок напиток 1 л", badge: "Подарок" },
      { name: "Ачичук", price: 1700, emoji: "🥗", description: "Свежий салат из овощей" },
    ],
  },
  {
    slug: "pizza",
    name: "Пицца",
    emoji: "🍕",
    products: [
      { name: "Маргарита", price: 2190, emoji: "🍕", description: "Классика с томатами и моцареллой" },
      { name: "Пепперони", price: 2390, emoji: "🍕", description: "С острой пепперони" },
      { name: "Болоньезе", price: 2390, emoji: "🍕", description: "С мясным соусом болоньезе" },
      { name: "Курица с грибами", price: 2590, emoji: "🍕", description: "Курица, грибы, сыр" },
      { name: "4 сезона", price: 2690, emoji: "🍕", description: "Четыре начинки в одной" },
      { name: "Хачапури по-аджарски", price: 2690, emoji: "🍞", description: "С яйцом и сливочным маслом" },
    ],
  },
  {
    slug: "fastfood",
    name: "Фастфуд",
    emoji: "🍔",
    products: [
      { name: "Картофель фри", price: 1090, emoji: "🍟", description: "Хрустящий картофель фри" },
      { name: "Картофельные шарики", price: 1090, emoji: "🧆", description: "Золотистые картофельные шарики" },
      { name: "Картофельные дольки", price: 1090, emoji: "🥔", description: "Запечённые дольки" },
      { name: "Гамбургер", price: 2490, emoji: "🍔", description: "Классический гамбургер с говядиной" },
      { name: "Чикен бургер", price: 2390, emoji: "🍔", description: "Бургер с куриной котлетой" },
      { name: "Чизбургер", price: 2450, emoji: "🍔", description: "Бургер с двойным сыром" },
      { name: "Чикен 10 шт", price: 2190, emoji: "🍗", description: "Куриные кусочки в панировке" },
      { name: "Донер куриный", price: 1390, emoji: "🌯", description: "Донер с курицей" },
      { name: "Донер говяжий", price: 1490, emoji: "🌯", description: "Донер с говядиной" },
      { name: "Бургер сэт", price: 3250, emoji: "🍔", description: "Бургер + фри + напиток 0.5 л", badge: "Сэт" },
      { name: "Донер сэт", price: 2590, emoji: "🌯", description: "Донер + фри + напиток 0.5 л", badge: "Сэт" },
    ],
  },
  {
    slug: "shashlik",
    name: "Шашлыки",
    emoji: "🥩",
    products: [
      { name: "Шашлык из баранины", price: 2090, emoji: "🥩", description: "Сочный шашлык на мангале" },
      { name: "Шашлык из говядины", price: 2090, emoji: "🥩", description: "Классический говяжий шашлык" },
      { name: "Шашлык из телятины", price: 2190, emoji: "🥩", description: "Нежная телятина на углях" },
      { name: "Шашлык из курицы", price: 1890, emoji: "🐔", description: "Куриный шашлык" },
      { name: "Люля кебаб", price: 2090, emoji: "🥙", description: "Рубленый люля на мангале" },
    ],
  },
  {
    slug: "garnir",
    name: "Гарниры",
    emoji: "🍚",
    products: [
      { name: "Картофельное пюре", price: 890, emoji: "🥔" },
      { name: "Рис отварной", price: 890, emoji: "🍚" },
    ],
  },
  {
    slug: "sauces",
    name: "Соусы",
    emoji: "🍯",
    products: [
      { name: "Кетчуп (порция)", price: 250, emoji: "🍅" },
      { name: "Майонез (порция)", price: 250, emoji: "🥚" },
      { name: "Сметана (порция)", price: 250, emoji: "🥛" },
      { name: "Соус шашлычный", price: 250, emoji: "🔥" },
      { name: "Соус чесночный", price: 250, emoji: "🧄" },
      { name: "Соус свит чили", price: 250, emoji: "🌶️" },
    ],
  },
  {
    slug: "vegetables",
    name: "Овощи",
    emoji: "🥬",
    products: [
      { name: "Картофель", price: 250, emoji: "🥔", unit: "кг" },
      { name: "Морковь", price: 350, emoji: "🥕", unit: "кг" },
      { name: "Лук репчатый", price: 300, emoji: "🧅", unit: "кг" },
      { name: "Помидоры", price: 1400, emoji: "🍅", unit: "кг" },
      { name: "Огурцы", price: 1000, emoji: "🥒", unit: "кг" },
      { name: "Капуста белокочанная", price: 350, emoji: "🥬", unit: "кг" },
      { name: "Перец болгарский", price: 1200, emoji: "🌶️", unit: "кг" },
      { name: "Свёкла", price: 500, emoji: "🟣", unit: "кг" },
      { name: "Чеснок", price: 2500, emoji: "🧄", unit: "кг" },
      { name: "Баклажан", price: 1200, emoji: "🍆", unit: "кг" },
      { name: "Кабачок", price: 1100, emoji: "🥒", unit: "кг" },
      { name: "Редис", price: 900, emoji: "🔴", unit: "пуч." },
      { name: "Зелень (укроп, петрушка)", price: 500, emoji: "🌿", unit: "пуч." },
      { name: "Салат листовой", price: 500, emoji: "🥗", unit: "пуч." },
      { name: "Имбирь", price: 3000, emoji: "🫚", unit: "кг" },
    ],
  },
  {
    slug: "fruits",
    name: "Фрукты",
    emoji: "🍎",
    products: [
      { name: "Яблоки", price: 1000, emoji: "🍎", unit: "кг" },
      { name: "Бананы", price: 1350, emoji: "🍌", unit: "кг" },
      { name: "Апельсины", price: 1400, emoji: "🍊", unit: "кг" },
      { name: "Мандарины", price: 1400, emoji: "🍊", unit: "кг" },
      { name: "Груши", price: 1700, emoji: "🍐", unit: "кг" },
      { name: "Виноград", price: 1400, emoji: "🍇", unit: "кг" },
      { name: "Гранат", price: 2300, emoji: "🔴", unit: "кг" },
      { name: "Лимон", price: 1500, emoji: "🍋", unit: "кг" },
      { name: "Хурма", price: 1200, emoji: "🟠", unit: "кг" },
      { name: "Киви", price: 1800, emoji: "🥝", unit: "кг" },
      { name: "Арбуз", price: 400, emoji: "🍉", description: "Сезонный товар", unit: "кг" },
      { name: "Дыня", price: 600, emoji: "🍈", description: "Сезонный товар", unit: "кг" },
    ],
  },
  {
    slug: "grocery",
    name: "Продукты",
    emoji: "🏪",
    products: [
      { name: "Хлеб белый", price: 200, emoji: "🍞", description: "Буханка", unit: "шт" },
      { name: "Хлеб бородинский", price: 400, emoji: "🍞", description: "Буханка", unit: "шт" },
      { name: "Лепёшка", price: 300, emoji: "🫓", unit: "шт" },
      { name: "Молоко 1 л", price: 850, emoji: "🥛", unit: "шт" },
      { name: "Кефир 1 л", price: 900, emoji: "🥛", unit: "шт" },
      { name: "Сметана 400 г", price: 1200, emoji: "🍶", unit: "шт" },
      { name: "Масло сливочное 500 г", price: 900, emoji: "🧈", unit: "шт" },
      { name: "Сыр 500 г", price: 1900, emoji: "🧀", unit: "шт" },
      { name: "Яйца 10 шт", price: 750, emoji: "🥚", description: "Десяток", unit: "уп." },
      { name: "Колбаса", price: 2700, emoji: "🌭", unit: "кг" },
      { name: "Рис", price: 750, emoji: "🍚", unit: "кг" },
      { name: "Макароны", price: 700, emoji: "🍝", unit: "кг" },
      { name: "Масло подсолнечное 1 л", price: 1500, emoji: "🌻", unit: "шт" },
      { name: "Сахар", price: 800, emoji: "🍬", unit: "кг" },
      { name: "Чай чёрный 100 пак.", price: 2500, emoji: "🍵", unit: "уп." },
      { name: "Кофе растворимый 500 г", price: 3500, emoji: "☕", unit: "шт" },
      { name: "Печенье", price: 2700, emoji: "🍪", unit: "кг" },
      { name: "Тушёнка 400 г", price: 2200, emoji: "🥫", unit: "шт" },
      { name: "Вода 1.5 л", price: 600, emoji: "💧", unit: "шт" },
      { name: "Сок 1 л", price: 800, emoji: "🧃", unit: "шт" },
      { name: "Сгущёнка 400 г", price: 750, emoji: "🥫", unit: "шт" },
      { name: "Варенье", price: 1600, emoji: "🍓", description: "Банка", unit: "шт" },
      { name: "Гречка", price: 950, emoji: "🌾", unit: "кг" },
      { name: "Овсянка 500 г", price: 500, emoji: "🥣", unit: "шт" },
      { name: "Лапша быстрого приготовления (5 шт)", price: 1000, emoji: "🍜", unit: "уп." },
      { name: "Майонез 400 г", price: 800, emoji: "🥚", unit: "шт" },
      { name: "Кетчуп 400 г", price: 850, emoji: "🍅", unit: "шт" },
      { name: "Шоколад 100 г", price: 1100, emoji: "🍫", unit: "шт" },
      { name: "Конфеты 500 г", price: 1500, emoji: "🍬", unit: "уп." },
      { name: "Вафли 200 г", price: 700, emoji: "🧇", unit: "шт" },
      { name: "Сушки 300 г", price: 900, emoji: "🥯", unit: "уп." },
      { name: "Сосиски 500 г", price: 2000, emoji: "🌭", unit: "шт" },
    ],
  },
  {
    slug: "tobacco",
    name: "Табачные изделия",
    emoji: "🚬",
    products: [
      { name: "Parliament", price: 1400, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "Marlboro", price: 1250, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "Winston", price: 1250, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "Camel", price: 1350, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "Kent", price: 1350, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "Bond", price: 1250, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "L&M", price: 1270, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "LD State Line", price: 1350, emoji: "🚬", description: "Пачка", unit: "шт" },
      { name: "Зажигалка", price: 400, emoji: "🔥", unit: "шт" },
      { name: "Спички", price: 200, emoji: "🔥", description: "Упаковка", unit: "уп." },
    ],
  },
  {
    slug: "hygiene",
    name: "Гигиена",
    emoji: "🧴",
    products: [
      { name: "Тапочки", price: 2500, emoji: "🩴", description: "Пара", unit: "шт" },
      { name: "Мыло туалетное 90 г", price: 400, emoji: "🧼", unit: "шт" },
      { name: "Ватные палочки 100 шт", price: 500, emoji: "🩹", unit: "уп." },
      { name: "Мыло хозяйственное 200 г", price: 300, emoji: "🧼", unit: "шт" },
      { name: "Стиральный порошок 1 кг", price: 1400, emoji: "🧺", unit: "шт" },
      { name: "Влажные салфетки 60 шт", price: 900, emoji: "🧻", unit: "уп." },
      { name: "Туалетная бумага", price: 200, emoji: "🧻", description: "Рулон", unit: "шт" },
      { name: "Дезодорант 150 мл", price: 2000, emoji: "🧴", unit: "шт" },
      { name: "Бритвы одноразовые 5 шт", price: 2500, emoji: "🪒", unit: "уп." },
      { name: "Зубная щётка", price: 800, emoji: "🪥", unit: "шт" },
      { name: "Зубная паста 100 мл", price: 1000, emoji: "🪥", unit: "шт" },
      { name: "Шампунь 400 мл", price: 2500, emoji: "🧴", unit: "шт" },
      { name: "Гель для душа 400 мл", price: 2200, emoji: "🚿", unit: "шт" },
    ],
  },
];

async function main() {
  // ── Администратор ───────────────────────────────────────────
  const adminLogin = process.env.SEED_ADMIN_LOGIN ?? "admin";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "admin12345";

  const admin = await prisma.user.upsert({
    where: { login: adminLogin },
    update: {},
    create: {
      login: adminLogin,
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "ADMIN",
      fullName: "Администратор",
    },
  });
  console.log(`Администратор: ${adminLogin} / ${adminPassword}`);

  // ── Каталог ─────────────────────────────────────────────────
  let productCount = 0;

  for (const [catIndex, cat] of CATALOG.entries()) {
    const category = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, emoji: cat.emoji, sortOrder: catIndex },
      create: {
        slug: cat.slug,
        name: cat.name,
        emoji: cat.emoji,
        sortOrder: catIndex,
      },
    });

    for (const [prodIndex, p] of cat.products.entries()) {
      const existing = await prisma.product.findFirst({
        where: { categoryId: category.id, name: p.name },
        select: { id: true },
      });

      const payload = {
        name: p.name,
        description: p.description ?? null,
        price: p.price,
        unit: p.unit ?? null,
        emoji: p.emoji,
        badge: p.badge ?? null,
        sortOrder: prodIndex,
        categoryId: category.id,
      };

      if (existing) {
        await prisma.product.update({ where: { id: existing.id }, data: payload });
      } else {
        await prisma.product.create({ data: payload });
      }
      productCount++;
    }
  }

  console.log(`Каталог: ${CATALOG.length} категорий, ${productCount} позиций`);

  // ── Демонстрационный осуждённый ─────────────────────────────
  // Нужен, чтобы сразу проверить вход и покупку. В бою — удалить.
  if (process.env.SEED_DEMO !== "false") {
    const demoLogin = "demo";
    const demoExists = await prisma.user.findUnique({ where: { login: demoLogin } });
    if (!demoExists) {
      const demo = await prisma.user.create({
        data: {
          login: demoLogin,
          passwordHash: await bcrypt.hash("demo12345", 12),
          role: "INMATE",
          fullName: "Демонстрационный Аккаунт Тестович",
          facility: "УЧ-1",
          unit: "Отряд 3",
          createdById: admin.id,
          searchIndex: "демонстрационный аккаунт тестович demo",
        },
      });
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: demo.id },
          data: { balance: 25000, totalDeposited: 25000 },
        });
        await tx.transaction.create({
          data: {
            userId: demo.id,
            type: "DEPOSIT",
            amount: 25000,
            balanceAfter: 25000,
            comment: "Стартовое зачисление (демо)",
            adminId: admin.id,
          },
        });
      });
      console.log(`Демо-осуждённый: ${demoLogin} / demo12345, баланс 25 000 ₸`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
