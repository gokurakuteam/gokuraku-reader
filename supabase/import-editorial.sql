-- One-time migration. Preserve newer editorial changes.
begin;
update reader_publishing.catalogue as t
set payload = src.value || t.payload
from jsonb_each($editorial$
{
  "1": {
    "edition": {
      "name": "Love Is an Illusion!",
      "original": "사랑은 환상!",
      "links": [
        "https://www.lezhin.com/ko/comic/illusion",
        "https://www.lezhinus.com/en/comic/loveillusion"
      ],
      "source": "https://www.mangaupdates.com/series/054fi3p/love-is-an-illusion",
      "mu": 7.43,
      "votes": 478
    },
    "heroCaption": "Все життя вважав себе альфою, аж поки не почалася тічка!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/fe1150246ad914a58d9d89f3d0caaf8dee3b440ecbdf6da59325037ea0505b7a.webp"
  },
  "2": {
    "edition": {
      "name": "Merry Marbling",
      "original": "메리 마블링",
      "links": [
        "https://page.kakao.com/content/59955273",
        "https://www.lezhinus.com/en/comic/merry_marbling_en"
      ],
      "source": "https://www.mangaupdates.com/series/p7vvjfe/merry-marbling",
      "mu": 7.73,
      "votes": 56
    },
    "heroCaption": "Милі зайчики роблять милі речі~",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/6b2393bfcffafc196facb8a345d7ec79e7f54d81d53f93fc1339b70b233207c7.webp"
  },
  "3": {
    "edition": {
      "name": "The Guy Inside Me",
      "original": "这题超纲了",
      "links": [
        "https://www.kuaikanmanhua.com/web/topic/8168/",
        "https://tapas.io/series/the-guy-inside-me/info"
      ],
      "source": "https://www.mangaupdates.com/series/nsu98vr/the-guy-inside-me",
      "mu": 7.77,
      "votes": 53
    },
    "heroCaption": "Хлопчики які застрягли... Один у одному!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/fb752af8a0ebf1c6725f95940b0bf83c594a242fd5de64ce96dff6cbec4248d3.webp"
  },
  "4": {
    "edition": {
      "name": "The Shape of Sympathy",
      "original": "동정의 형태",
      "links": [
        "https://ridibooks.com/books/2404002030",
        "https://tapas.io/series/the-shape-of-sympathy-comic/info"
      ],
      "source": "https://www.mangaupdates.com/series/026y55y/the-shape-of-sympathy",
      "mu": 7.95,
      "votes": 201
    },
    "heroCaption": "Двоє хлопців напились, переспали.",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/663f2bb94dcfbf7ecd457f3d55c1dd3b994fa4f2c7bdb0daa7e5ee81d71c999e.webp"
  },
  "5": {
    "edition": {
      "name": "Sugar Dog Life",
      "original": "シュガードッグライフ",
      "links": [
        "https://renta.papy.co.jp/renta/sc/frm/item/206787/title/693587/",
        "https://kodansha.us/series/sugar-dog-life/"
      ],
      "source": "https://www.mangaupdates.com/series/p98vclz/sugar-dog-life",
      "mu": 8.03,
      "votes": 305
    },
    "heroCaption": "Поліцейський переплутав дорослого студента з п'яним школярем!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/1ffcba087765a6e7c2e39a3e206f357dc331d4f15b263c55e9812450be58496b.webp"
  },
  "6": {
    "edition": {
      "name": "My Cat Is a Bit Different",
      "original": "我家的猫有点不一样",
      "links": [
        "https://m.weibo.cn/detail/4569820831948009"
      ],
      "source": "https://www.mangaupdates.com/series/uq74euc/my-cat-is-a-bit-different",
      "mu": 7.22,
      "votes": 16
    },
    "heroCaption": "Коли твій котик живе своє найкраще дивне життя~",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/35ce7fe58bf21e5d25ac72d5732fe900a9435916312a7ce0fae1f9cdad9f9392.webp"
  },
  "7": {
    "edition": {
      "name": "Play Pretend",
      "original": "Play Pretend",
      "links": [
        "https://tapas.io/series/Play-Pretend-BL"
      ]
    },
    "heroCaption": "Вдавали пару для шкільного проєкту, поки жарт не зайшов занадто далеко!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/8548b625a439fa22d8548378bd45f152092cb0e53201ad290157e77d6f38cf82.webp"
  },
  "8": {
    "edition": {
      "name": "Ichi the Witch",
      "original": "魔男のイチ",
      "links": [
        "https://www.shueisha.co.jp/books/search/search.html?seriesid=125875",
        "https://mangaplus.shueisha.co.jp/titles/100348"
      ],
      "source": "https://www.mangaupdates.com/series/w4n9voh/ichi-the-witch",
      "mu": 7.65,
      "votes": 116
    },
    "heroCaption": "У світі, де чаклують лише відьми, один хлопчина ламає всі правила!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/2adca1349af883a1ae991a26bf580df5da8c5245cd70f92977ab93b4bd0037ea.webp"
  },
  "9": {
    "edition": {
      "name": "The Story of How I Confessed to a \"Normal\" Boy and Got an Unexpected Response",
      "original": "“普通”の男子に告白したら予想外の反応が返ってきた話",
      "links": [
        "https://www.pixiv.net/en/artworks/114250059"
      ],
      "source": "https://www.mangaupdates.com/series/t5drxyd/the-story-of-how-i-confessed-to-a-normal-boy-and-got-an-unexpected-response",
      "mu": 6.39,
      "votes": 5
    },
    "heroCaption": "Зізнався «гетеросексуальному» другові й приготувався до відмови... але дарма!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/472ad3988e127240c5bf023ab2839535384d5e2cea238738cf666e7bb1bd8884.webp"
  },
  "10": {
    "edition": {
      "name": "Kon-kon Ton-ton",
      "original": "こんこんとんとん",
      "links": [
        "https://www.cmoa.jp/title/288606/"
      ]
    },
    "heroCaption": "Двоє впертих хлопців, які скоріше помруть, ніж поступляться одне одному.",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/65b9f493e3cf1cd2d24e228e82193ea62c06dc048cbb67d0a219c27a8eeb5fcd.webp"
  },
  "11": {
    "edition": {
      "name": "Jujutsu Kaisen: Dedicated to You",
      "original": "呪術廻戦 · 君に捧ぐ",
      "links": [
        "https://otakurepublic.com/product/product_page_8431287.html"
      ],
      "translated": true
    },
    "heroCaption": "Нехай увесь світ вважає тебе злом — я буду поруч.",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/5634b5905fc54c7cb6989f544438abea11b01443fb5dfc07ac7cfee3da385205.webp"
  },
  "12": {
    "edition": {
      "name": "The One I Like",
      "original": "",
      "links": [],
      "translated": true
    },
    "heroCaption": "Хотів підійти до дівчини, але чому цей хлопець дивиться ТАК?!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/f1b55e85856d562f1b81a84b529fe079dfd034a1c05b9b592a88866d53b66772.webp"
  },
  "13": {
    "edition": {
      "name": "My Classmate Ren-kun Is Kinda Scary",
      "original": "隣の蓮君はちょっと怖い",
      "links": [
        "https://comic.pixiv.net/works/8913",
        "https://linktr.ee/animateintlrenkun"
      ],
      "source": "https://www.mangaupdates.com/series/ynf1svs/tonari-no-ren-kun-wa-chotto-kowai",
      "mu": 7.6,
      "votes": 56
    },
    "heroCaption": "Грізний хуліган для всіх, але плюшевий котик для свого кращого друга!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/afa846f0b1f014396ba631768d683975456c2084e65d2ff55ece058028557dfb.webp"
  },
  "14": {
    "edition": {
      "name": "The Husky and His White Cat Shizun",
      "original": "二哈和他的白猫师尊",
      "links": [
        "https://www.kuaikanmanhua.com/web/topic/11037/"
      ],
      "source": "https://www.mangaupdates.com/series/4x6gayf/the-husky-and-his-white-cat-shizun",
      "mu": 7.34,
      "votes": 30
    },
    "heroCaption": "Імператор все життя ненавидів учителя, а виявилося — той завжди його беріг...",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/fb431d6f1d89d37c1ed502df881a005e71c6554f6421ec668474110d99060d52.webp"
  },
  "15": {
    "edition": {
      "name": "The Villain Wants to Live",
      "original": "악당은 살고 싶다",
      "links": [
        "https://www.munpia.com/novel/detail/236702",
        "https://ridibooks.com/books/2057151411"
      ]
    },
    "heroCaption": "Переродився босом гри, який помирає в 999 проходженнях із 1000!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/29334feeabaf08e66eef4a1828028c58899b26277287c1d1bfe33fd911b12720.webp"
  },
  "16": {
    "edition": {
      "name": "After I Left, the Prince Was Overcome with Grief",
      "original": "我走后，王爷痛不欲生",
      "links": [
        "https://www.shubl.com/book/book_detail/100490941"
      ],
      "translated": true
    },
    "heroCaption": "Зневажав і відштовхував, а коли той зник — збожеволів від каяття.",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/e410a5c789568bf7785eb60d457ec96a2a10bcfc5da9755b447fea6a2c9b8ebf.webp"
  },
  "17": {
    "edition": {
      "name": "The 11th School Trip",
      "original": "11번째 수학여행",
      "links": [
        "https://ridibooks.com/books/505085752",
        "https://manta.net/en/series/the-11th-school-trip?seriesId=3304"
      ],
      "source": "https://www.mangaupdates.com/series/ye7wczz/the-11th-school-trip",
      "mu": 7.56,
      "votes": 17
    },
    "heroCaption": "Кривава часова петля екскурсії: кожен рятує іншого ціною власного життя!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/a16868c2b488cd0e53026a1ac6104c04381a290c6583e9dafc92a8305d6f113d.webp"
  },
  "18": {
    "edition": {
      "name": "Checkmate! Capture My Heart",
      "original": "水蓝色棋局",
      "links": [
        "https://www.kuaikanmanhua.com/web/topic/13521/",
        "https://tapas.io/series/checkmate-capture-my-heart/info"
      ],
      "source": "https://www.mangaupdates.com/series/acxzugi/checkmate-capture-my-heart",
      "mu": 7.29,
      "votes": 30
    },
    "heroCaption": "Двоє хлопців соромляться зізнатися, тому за справу беруться їхні сестри-яойниці!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/98a85515f6d19a08a7068f49c2aa3b113ad520a6a1e8a45884676cc205ffd7ff.webp"
  },
  "19": {
    "edition": {
      "name": "Milk Tea",
      "original": "MILK TEA",
      "links": [
        "https://bs-garden.com/product/milk-tea/",
        "https://www.ebookrenta.com/renta/sc/frm/item/146185"
      ],
      "source": "https://www.mangaupdates.com/series/su6cbgt/milk-tea-kumaneko",
      "mu": 6.84,
      "votes": 68
    },
    "heroCaption": "Терпіти не міг друга свого дядька... поки вони не опинилися в одному ліжку!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/c03e5c918f619401b216b8f0a4672ca5d8fbdbb1444ff749aa669482c4c1f417.webp"
  },
  "20": {
    "edition": {
      "name": "Odd Relations — An Eye for an Eye",
      "original": "[성비단] 이상가족",
      "links": [
        "https://www.mrblue.com/event/detail/20570"
      ],
      "source": "https://www.mangaupdates.com/series/b13cz3b/mr-blue-bl-short-stories-odd-relations",
      "mu": 6.46,
      "votes": 7
    },
    "heroCaption": "Один дах, одна родина і надто небезпечні заборонені зв'язки...",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/9690a750e63ff65c965ca31d609098d4d8f46fc9841a5a9a72ee0700d3d6a759.webp"
  },
  "21": {
    "edition": {
      "name": "Xiao Gou Diule Hun",
      "original": "小苟丢了魂",
      "links": [
        "https://ac.qq.com/Comic/comicInfo/id/656695",
        "https://manga.bilibili.com/detail/mc38860"
      ],
      "source": "https://www.mangaupdates.com/series/sl66ufz/xiao-gou-diule-hun",
      "mu": 6.29,
      "votes": 1
    },
    "heroCaption": "Справжній магніт для нечисті, який насправді до смерті боїться привидів!",
    "heroImage": "https://i.ibb.co/Kz7K0CWg/Gemini-Generated-Image-dhfjrldhfjrldhfj.webp"
  },
  "22": {
    "edition": {
      "name": "Yang Ilwoo and Me",
      "original": "양일우와 나",
      "links": [
        "https://www.lezhin.com/ko/comic/ilwoo_and_me",
        "https://ridibooks.com/books/2404033128"
      ],
      "source": "https://www.mangaupdates.com/series/q7iwewl/yang-ilwoo-and-me",
      "mu": 8.07,
      "votes": 57
    },
    "heroCaption": "Двоє самотніх хлопців зі зламаними долями знаходять прихисток одне в одному.",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/b60bcbc3180a0b6917a7f81a9225f2ed98809da4fa2fdc7ad22b0c3f581cf3c8.webp"
  },
  "23": {
    "edition": {
      "name": "Bloody Moon",
      "original": "블러디 문",
      "links": [
        "https://www.tappytoon.com/en/book/bloody-moon"
      ],
      "source": "https://www.mangaupdates.com/series/ototnmq/bloody-moon-yuzuya",
      "mu": 7.18,
      "votes": 38
    },
    "heroCaption": "Йшов убити ворожого принца, а натомість став його бранцем... і не тільки!",
    "heroImage": "https://cdn.dgmanga.app/general/1765015234115-96b8749b0e6af90b-eb78c2b6-e6cd-4d79-98d1-36ec5f36a59e.webp"
  },
  "24": {
    "edition": {
      "name": "Kingin Sasameku Himitsu wa Yoru",
      "original": "金銀ささめくひみつは夜",
      "links": [
        "https://www.cmoa.jp/title/274688/"
      ],
      "source": "https://www.mangaupdates.com/series/gtx72mk/kingin-sasameku-himitsu-wa-yoru",
      "mu": 7.84,
      "votes": 70
    },
    "heroCaption": "Вдень рятує державу магією, а вночі розкриває пікантні таємниці~",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/1da5e6fe2e7083158ef969b88356d444a8dd2dea483074da13feeaeae1bdc272.webp"
  },
  "25": {
    "edition": {
      "name": "The Perfect Curse",
      "original": "완벽한 저주의 나쁜 예",
      "links": [
        "https://ridibooks.com/books/3543003558",
        "https://manta.net/en/series/the-perfect-curse?seriesId=3884"
      ],
      "source": "https://www.mangaupdates.com/series/z1qn67c/the-perfect-curse",
      "mu": 7.29,
      "votes": 25
    },
    "heroCaption": "Дівчина взяла ім'я померлого брата й стала «скаженим собакою» королівства!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/79db4c6ec1c9c92f5873be0658bcc360c5d2523f9a8c0ca2ba50b23919b59f11.webp"
  },
  "26": {
    "edition": {
      "name": "Smoke Screen",
      "original": "Smoke Screen",
      "links": [
        "https://tobe.aladin.co.kr/s/10069",
        "https://www.aladin.co.kr/shop/wproduct.aspx?start=short&ItemId=379512214"
      ],
      "source": "https://www.mangaupdates.com/series/by6riox/smoke-screen",
      "mu": 6.27,
      "votes": 26
    },
    "heroCaption": "Одне необережне слово запустило ланцюжок чуток і дивних почуттів.",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/de87807f0fe7da7971e4a39016f421a476f7221f352f30f8e34bbe18c2c89293.webp"
  },
  "27": {
    "edition": {
      "name": "Checkmate",
      "original": "체크메이트",
      "links": [
        "https://www.lezhin.com/ko/comic/check_mate",
        "https://www.lezhinus.com/en/comic/check_mate_en"
      ],
      "source": "https://www.mangaupdates.com/series/zbkipee/checkmate-tan",
      "mu": 8.27,
      "votes": 249
    },
    "heroCaption": "Від першої ненависті до одержимості: репортер укладає зухвалу угоду з кумиром!",
    "heroImage": "https://cdn.dgmanga.app/titles/6934df67f313014416371ba3/1765106931658-1e69466f89d39aaa-cover.webp"
  },
  "28": {
    "edition": {
      "name": "Ballboy Tactics",
      "original": "볼보이 택틱스",
      "links": [
        "https://ridibooks.com/books/2404011483",
        "https://www.lezhinus.com/en/comic/ballboy"
      ],
      "source": "https://www.mangaupdates.com/series/uwygx1g/ballboy-tactics",
      "mu": 7.61,
      "votes": 100
    },
    "heroCaption": "Олімпійський призер з гімнастики дізнається, що вижити в універі куди складніше!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/cf42694190e24496d8150f1ffb3428d4ac655f3902cda319dc6cdee5f5836557.webp"
  },
  "29": {
    "edition": {
      "name": "Unnormal",
      "original": "언노멀",
      "links": [
        "https://toptoon.com/comic/ep_list/unnormal_re"
      ],
      "source": "https://www.mangaupdates.com/series/z7me365/unnormal",
      "mu": 6.15,
      "votes": 2
    },
    "heroCaption": "Прокинувся після річної коми: пам'ять стерта, а коханий еспер раптом став чужим...",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/8e9a48354367dbdb4f43841623e4d74ba81a22a37508e2e87d2c1d1b3074baf6.webp"
  },
  "30": {
    "edition": {
      "name": "Master from Another World",
      "original": "이세계 노예주",
      "links": [
        "https://ridibooks.com/books/3498025887",
        "https://manta.net/en/series/master-from-another-world-full-ver?seriesId=3982"
      ],
      "source": "https://www.mangaupdates.com/series/s21iuuc/master-from-another-world",
      "mu": 6.3,
      "votes": 19
    },
    "heroCaption": "Потрапив в інший світ, став рабом, а перше завдання — прислуговувати пану вночі?!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/834132d77b531974f33ddb676126de8879b4b63e02890278af94a64e8583acd8.webp"
  },
  "31": {
    "edition": {
      "name": "Robber x Lover",
      "original": "우렁강도",
      "links": [
        "https://page.kakao.com/content/53275341",
        "https://www.lezhinus.com/en/comic/robberxlover"
      ],
      "source": "https://www.mangaupdates.com/series/v4d565r/robber-x-lover",
      "mu": 7.87,
      "votes": 110
    },
    "heroCaption": "Злодій увірвався в квартиру не красти, а готувати й прибирати заради продовження манґи!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/a684cefd0e05f835f8235ff316e8bbcfc6ba8a6569c85903587b0e4416d9126f.webp"
  },
  "32": {
    "edition": {
      "name": "Don’t Laugh, Shijima-san",
      "original": "笑わないでよ しじまさん",
      "links": [
        "https://shonenjumpplus.com/magazine/9253191255209039994"
      ],
      "source": "https://www.mangaupdates.com/series/gsz36f1/warawanaide-yo-shijima-san",
      "mu": 6.53,
      "votes": 50
    },
    "heroCaption": "Дівчина, яка завжди весело сміється... поки не покаже свій темний секрет!",
    "heroImage": "https://gokuraku.gokurakuteam.workers.dev/pages/34bbbe38ca307ec244fc0f8173a93cfce79cef22b3cd5a0489f6c4e0f0d03d81.webp"
  },
  "33": {
    "edition": {
      "name": "Press 0 for Customer Support",
      "original": "상담원 연결 0번",
      "links": [
        "https://www.mrblue.com/webtoon/wt_000072604",
        "https://tapas.io/series/press-0-for-customer-support-mature/info"
      ],
      "source": "https://www.mangaupdates.com/series/tfeoes7/press-0-for-customer-support",
      "mu": 6.69,
      "votes": 10
    }
  }
}
$editorial$::jsonb) as src
where t.chapter_id = 0 and t.manga = src.key::int;
commit;
