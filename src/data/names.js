// 各地区命名习惯（原创人物）。每个地区有独立规则，而非统一模板。
(function (NX) {
  'use strict';
  const R = {
    ESP: { name: '西班牙', flag: '🇪🇸', w: 8, cities: ['Madrid', 'Sevilla', 'Valencia', 'Bilbao', 'Málaga', 'Zaragoza', 'Vigo', 'Gijón', 'Murcia', 'Cádiz'],
      first: ['Álvaro', 'Iker', 'Pablo', 'Sergio', 'Javier', 'Diego', 'Marcos', 'Hugo', 'Adrián', 'Raúl', 'Unai', 'Mikel', 'Rubén', 'Óscar', 'Gonzalo', 'Íñigo', 'Dani', 'Aitor', 'Borja', 'Nacho', 'Jorge', 'Alejandro', 'Martín', 'Lucas'],
      last: ['García', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Romero', 'Navarro', 'Ruiz', 'Ortega', 'Delgado', 'Castillo', 'Herrera', 'Prieto', 'Vidal', 'Soler', 'Iturralde', 'Etxeberria', 'Morales', 'Gil', 'Cabrera', 'Molina', 'Rivas', 'Campos', 'Serrano'],
      rule: 'spanish' },
    ENG: { name: '英格兰', flag: '🏴', w: 8, cities: ['London', 'Manchester', 'Liverpool', 'Leeds', 'Birmingham', 'Bristol', 'Newcastle', 'Sheffield', 'Nottingham', 'Brighton'],
      first: ['Jack', 'Harry', 'Oliver', 'George', 'Charlie', 'James', 'Callum', 'Mason', 'Reece', 'Tyler', 'Jordan', 'Kieran', 'Ben', 'Sam', 'Lewis', 'Connor', 'Declan', 'Jamie', 'Liam', 'Owen', 'Ethan', 'Archie', 'Theo', 'Freddie'],
      last: ['Smith', 'Walker', 'Thompson', 'Wright', 'Hughes', 'Clarke', 'Bennett', 'Turner', 'Ward', 'Cooper', 'Hall', 'Foster', 'Marsh', 'Fletcher', 'Barnes', 'Holt', 'Ashworth', 'Pickering', 'Dawson', 'Kirby', 'Lowe', 'Crane', 'Webb', 'Mills'],
      rule: 'western' },
    ITA: { name: '意大利', flag: '🇮🇹', w: 7, cities: ['Milano', 'Roma', 'Torino', 'Napoli', 'Firenze', 'Genova', 'Bologna', 'Bari', 'Verona', 'Palermo'],
      first: ['Lorenzo', 'Matteo', 'Alessandro', 'Federico', 'Davide', 'Riccardo', 'Gianluca', 'Simone', 'Nicolò', 'Andrea', 'Marco', 'Stefano', 'Daniele', 'Fabio', 'Leonardo', 'Tommaso', 'Pietro', 'Emanuele', 'Luca', 'Giacomo'],
      last: ['Rossi', 'Bianchi', 'Esposito', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Rinaldi', 'Caruso', 'Ferraro', 'Galli'],
      rule: 'western' },
    GER: { name: '德国', flag: '🇩🇪', w: 7, cities: ['Berlin', 'München', 'Hamburg', 'Köln', 'Frankfurt', 'Stuttgart', 'Dortmund', 'Leipzig', 'Bremen', 'Hannover'],
      first: ['Lukas', 'Leon', 'Jonas', 'Niklas', 'Maximilian', 'Felix', 'Tim', 'Jan', 'Florian', 'Kai', 'Julian', 'Moritz', 'Tobias', 'Fabian', 'Sebastian', 'Mats', 'Paul', 'Erik', 'Henrik', 'Lennart'],
      last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Wagner', 'Becker', 'Hoffmann', 'Koch', 'Richter', 'Wolf', 'Neumann', 'Krüger', 'Brandt', 'Vogel', 'Hartmann', 'Lehmann', 'Kaiser', 'Seidel', 'Winkler', 'Albrecht', 'Brenner'],
      rule: 'western' },
    FRA: { name: '法国', flag: '🇫🇷', w: 7, cities: ['Paris', 'Marseille', 'Lyon', 'Lille', 'Nantes', 'Bordeaux', 'Toulouse', 'Nice', 'Rennes', 'Montpellier'],
      first: ['Lucas', 'Théo', 'Antoine', 'Kylian', 'Hugo', 'Mathis', 'Raphaël', 'Ousmane', 'Adrien', 'Clément', 'Moussa', 'Benjamin', 'Jules', 'Enzo', 'Yanis', 'Bastien', 'Nathan', 'Aurélien', 'Sofiane', 'Maxence'],
      last: ['Martin', 'Bernard', 'Dubois', 'Laurent', 'Lefebvre', 'Moreau', 'Girard', 'Fontaine', 'Rousseau', 'Mercier', 'Blanc', 'Garnier', 'Chevalier', 'Diallo', 'Traoré', 'Benali', 'Lambert', 'Faure', 'Perrin', 'Gauthier', 'Camara', 'Kanté'],
      rule: 'western' },
    BRA: { name: '巴西', flag: '🇧🇷', w: 8, cities: ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Porto Alegre', 'Salvador', 'Recife', 'Fortaleza', 'Curitiba', 'Santos', 'Manaus'],
      first: ['Gabriel', 'Lucas', 'Matheus', 'Rafael', 'Thiago', 'Bruno', 'Vinícius', 'Felipe', 'Rodrigo', 'Gustavo', 'Diego', 'Leandro', 'Caio', 'Everton', 'Wesley', 'Douglas', 'Renan', 'Igor', 'Murilo', 'Arthur'],
      last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima', 'Araújo', 'Ferreira', 'Carvalho', 'Gomes', 'Barbosa', 'Ribeiro', 'Martins', 'Rocha', 'Moura', 'Teixeira'],
      nick: ['Juninho', 'Dudu', 'Tetê', 'Pedrinho', 'Biel', 'Zé Rafael', 'Kaká Lima', 'Neto', 'Toninho', 'Fabinho', 'Marquinhos', 'Ronny', 'Paulinho', 'Robinho Costa', 'Didi', 'Luizão', 'Edinho', 'Serginho', 'Jair', 'Thiaguinho'],
      rule: 'brazil' },
    ARG: { name: '阿根廷', flag: '🇦🇷', w: 6, cities: ['Buenos Aires', 'Rosario', 'Córdoba', 'La Plata', 'Mendoza', 'Mar del Plata', 'Santa Fe', 'Tucumán'],
      first: ['Lautaro', 'Nicolás', 'Facundo', 'Julián', 'Agustín', 'Franco', 'Gonzalo', 'Ezequiel', 'Thiago', 'Enzo', 'Valentín', 'Matías', 'Rodrigo', 'Joaquín', 'Santiago', 'Leandro', 'Emiliano', 'Tomás'],
      last: ['González', 'Rodríguez', 'Gómez', 'Díaz', 'Álvarez', 'Pérez', 'Sosa', 'Acosta', 'Medina', 'Benítez', 'Romero', 'Paredes', 'Correa', 'Funes', 'Quiroga', 'Villalba', 'Ledesma', 'Peralta'],
      rule: 'western' },
    NED: { name: '荷兰', flag: '🇳🇱', w: 5, cities: ['Amsterdam', 'Rotterdam', 'Eindhoven', 'Utrecht', 'Groningen', 'Den Haag', 'Arnhem', 'Tilburg'],
      first: ['Daan', 'Sem', 'Bram', 'Jesper', 'Ruben', 'Thijs', 'Luuk', 'Joris', 'Stijn', 'Wout', 'Milan', 'Noah', 'Jurriën', 'Teun', 'Sven', 'Koen'],
      last: ['de Jong', 'Jansen', 'de Vries', 'van den Berg', 'van Dijk', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'Bos', 'Vos', 'Peters', 'Hendriks', 'van Leeuwen', 'Dekker', 'Brouwer'],
      rule: 'western' },
    POR: { name: '葡萄牙', flag: '🇵🇹', w: 5, cities: ['Lisboa', 'Porto', 'Braga', 'Coimbra', 'Funchal', 'Faro', 'Guimarães', 'Setúbal'],
      first: ['João', 'Diogo', 'Rúben', 'Bernardo', 'Gonçalo', 'Tiago', 'Rafael', 'Nuno', 'Francisco', 'André', 'Vitinha', 'Pedro', 'Rui', 'Miguel', 'Fábio', 'Hélder'],
      last: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Costa', 'Carvalho', 'Mendes', 'Neves', 'Cancelo', 'Fonseca', 'Pinto', 'Moutinho', 'Teixeira', 'Leão', 'Guerreiro', 'Simões'],
      rule: 'western' },
    JPN: { name: '日本', flag: '🇯🇵', w: 4, cities: ['Tokyo', 'Osaka', 'Yokohama', 'Nagoya', 'Sapporo', 'Kobe', 'Fukuoka', 'Kyoto', 'Hiroshima', 'Sendai'],
      first: ['Haruto', 'Sota', 'Yuto', 'Ren', 'Kaito', 'Riku', 'Takumi', 'Daiki', 'Kenta', 'Shota', 'Yuki', 'Hiroki', 'Kaoru', 'Ritsu', 'Takefusa', 'Wataru'],
      last: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Matsumoto', 'Inoue', 'Kimura', 'Hayashi', 'Endo', 'Mitoma'],
      rule: 'japan' },
    CHN: { name: '中国', flag: '🇨🇳', w: 4, cities: ['上海', '北京', '广州', '成都', '武汉', '大连', '青岛', '深圳', '杭州', '西安'],
      first: ['子豪', '浩然', '宇轩', '俊杰', '天宇', '博文', '志强', '晨阳', '一鸣', '嘉诚', '泽宇', '思远', '明辉', '文博', '建国', '凯', '磊', '鹏', '旭', '震'],
      last: ['王', '李', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '马', '朱', '胡', '郭', '何', '林', '罗', '高'],
      rule: 'chinese' },
    KOR: { name: '韩国', flag: '🇰🇷', w: 3, cities: ['Seoul', 'Busan', 'Incheon', 'Daegu', 'Ulsan', 'Suwon', 'Jeonju', 'Pohang'],
      first: ['Min-jae', 'Heung-min', 'Kang-in', 'Seung-ho', 'Ji-sung', 'Hyun-woo', 'Jae-sung', 'Dong-hyun', 'Sung-yong', 'Ui-jo', 'Woo-young', 'Tae-hwan'],
      last: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Hwang', 'Son', 'Oh'],
      rule: 'korean' },
    NGA: { name: '尼日利亚', flag: '🇳🇬', w: 4, cities: ['Lagos', 'Abuja', 'Kano', 'Ibadan', 'Enugu', 'Port Harcourt', 'Benin City'],
      first: ['Chinedu', 'Emeka', 'Oluwaseun', 'Victor', 'Samuel', 'Ademola', 'Kelechi', 'Tobi', 'Ifeanyi', 'Ahmed', 'Wilfred', 'Moses', 'Taiwo', 'Kenneth'],
      last: ['Okafor', 'Adeyemi', 'Okonkwo', 'Eze', 'Balogun', 'Nwankwo', 'Ibrahim', 'Obi', 'Adebayo', 'Chukwu', 'Onuachu', 'Iheanacho', 'Akinola', 'Ndidi'],
      rule: 'western' },
    SCA: { name: '北欧', flag: '🇸🇪', w: 4, cities: ['Stockholm', 'Göteborg', 'Oslo', 'Bergen', 'København', 'Aarhus', 'Malmö', 'Trondheim'],
      first: ['Erik', 'Lars', 'Magnus', 'Oskar', 'Viktor', 'Anders', 'Emil', 'Kasper', 'Rasmus', 'Mikkel', 'Sander', 'Linus', 'Joakim', 'Albin', 'Mathias', 'Nils'],
      last: ['Andersson', 'Johansson', 'Nilsson', 'Larsen', 'Hansen', 'Jensen', 'Pedersen', 'Berg', 'Lindqvist', 'Holm', 'Dahl', 'Strand', 'Ekström', 'Sørensen', 'Halvorsen', 'Lund'],
      rule: 'western' },
    ISL: { name: '冰岛', flag: '🇮🇸', w: 1, cities: ['Reykjavík', 'Akureyri', 'Kópavogur', 'Hafnarfjörður'],
      first: ['Gunnar', 'Aron', 'Jón', 'Sigurður', 'Birkir', 'Ragnar', 'Hörður', 'Kári', 'Arnór', 'Elías', 'Hákon', 'Ísak'],
      last: [], fathers: ['Gunnar', 'Jón', 'Sigurð', 'Einar', 'Magnús', 'Ólaf', 'Stefán', 'Björn', 'Kristján', 'Þór'],
      rule: 'icelandic' },
    CRO: { name: '克罗地亚/塞尔维亚', flag: '🇭🇷', w: 3, cities: ['Zagreb', 'Split', 'Rijeka', 'Beograd', 'Novi Sad', 'Osijek', 'Niš'],
      first: ['Luka', 'Ivan', 'Marko', 'Mateo', 'Josip', 'Dejan', 'Nikola', 'Filip', 'Ante', 'Dušan', 'Stefan', 'Petar', 'Mario', 'Domagoj'],
      last: ['Horvat', 'Kovačević', 'Babić', 'Marić', 'Jurić', 'Novak', 'Perić', 'Petrović', 'Jovanović', 'Nikolić', 'Marković', 'Stanković', 'Pavlović', 'Vuković'],
      rule: 'western' },
    TUR: { name: '土耳其', flag: '🇹🇷', w: 2, cities: ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Trabzon', 'Antalya', 'Konya'],
      first: ['Arda', 'Emre', 'Burak', 'Cengiz', 'Hakan', 'Kerem', 'Mert', 'Ozan', 'Yusuf', 'Kaan', 'Orkun', 'Çağlar', 'Ferdi', 'Barış'],
      last: ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Polat', 'Erdem'],
      rule: 'western' },
    USA: { name: '美国', flag: '🇺🇸', w: 3, cities: ['New York', 'Los Angeles', 'Chicago', 'Seattle', 'Atlanta', 'Dallas', 'Portland', 'Boston', 'Denver'],
      first: ['Tyler', 'Christian', 'Weston', 'Brenden', 'Gio', 'Jordan', 'Walker', 'Cole', 'Landon', 'Caden', 'Gianluca', 'Reggie', 'Josh', 'Malik'],
      last: ['Adams', 'Johnson', 'Miller', 'Davis', 'Robinson', 'Pulisic', 'McKennie', 'Reyna', 'Turner', 'Carter', 'Brooks', 'Hayes', 'Sullivan', 'Morgan'],
      rule: 'western' },
    MEX: { name: '墨西哥', flag: '🇲🇽', w: 3, cities: ['Ciudad de México', 'Guadalajara', 'Monterrey', 'Puebla', 'Tijuana', 'León', 'Toluca'],
      first: ['Hirving', 'Edson', 'Raúl', 'Santiago', 'Diego', 'Alexis', 'Orbelín', 'Héctor', 'César', 'Luis', 'Jesús', 'Uriel', 'Érick', 'Andrés'],
      last: ['Hernández', 'Ramírez', 'Torres', 'Flores', 'Vega', 'Guardado', 'Ochoa', 'Lozano', 'Jiménez', 'Reyes', 'Aguilar', 'Mendoza', 'Salcedo', 'Cortés'],
      rule: 'spanish' },
    GHA: { name: '加纳/科特迪瓦', flag: '🇬🇭', w: 3, cities: ['Accra', 'Kumasi', 'Abidjan', 'Tamale', 'Bouaké', 'Takoradi'],
      first: ['Kwame', 'Kofi', 'Yaw', 'Kwabena', 'Thomas', 'Jordan', 'Didier', 'Serge', 'Franck', 'Wilfried', 'Ibrahim', 'Seko', 'Yves'],
      last: ['Mensah', 'Asante', 'Boateng', 'Owusu', 'Agyemang', 'Partey', 'Kouassi', 'Koné', 'Bamba', 'Zaha', 'Gyan', 'Essien', 'Kessié', 'Aurier'],
      rule: 'western' },
  };
  function makeName(rng, code) {
    const r = R[code];
    switch (r.rule) {
      case 'chinese': return { full: rng.pick(r.last) + rng.pick(r.first), short: null };
      case 'japan': { const l = rng.pick(r.last), f = rng.pick(r.first); return { full: f + ' ' + l, short: l }; }
      case 'korean': { const l = rng.pick(r.last), f = rng.pick(r.first); return { full: l + ' ' + f, short: l }; }
      case 'icelandic': { const f = rng.pick(r.first); const fa = rng.pick(r.fathers); return { full: f + ' ' + fa + 'sson', short: f }; }
      case 'brazil': {
        if (rng.chance(0.3)) { const n = rng.pick(r.nick); return { full: n, short: n }; }
        const l = rng.pick(r.last); return { full: rng.pick(r.first) + ' ' + l, short: l };
      }
      case 'spanish': {
        const f = rng.pick(r.first), l1 = rng.pick(r.last);
        if (rng.chance(0.25)) { let l2 = rng.pick(r.last); if (l2 === l1) l2 = rng.pick(r.last); return { full: f + ' ' + l1 + ' ' + l2, short: l1 }; }
        return { full: f + ' ' + l1, short: l1 };
      }
      default: { const l = rng.pick(r.last); return { full: rng.pick(r.first) + ' ' + l, short: l }; }
    }
  }
  NX.REGIONS = R;
  NX.makeName = makeName;
  NX.pickRegion = rng => rng.weighted(Object.keys(R), k => R[k].w);
  // 原创俱乐部命名素材
  NX.CLUB_WORDS = {
    prefix: ['NEON', 'IRON', 'AURORA', 'NOVA', 'QUANTUM', 'CRIMSON', 'SILVER', 'STORM', 'TITAN', 'ORBITAL', 'VOLT', 'OBSIDIAN', 'SOLAR', 'ARC', 'CYBER', 'ZENITH', 'ECLIPSE', 'PHANTOM', 'VECTOR', 'HELIX', 'APEX', 'NEXUS', 'PULSE', 'ONYX'],
    suffix: ['FC', 'UNITED', 'ATHLETIC', 'CITY', 'DYNAMO', 'TITANS', 'WOLVES', 'RANGERS', 'SC', 'STARS', 'LIONS', 'FALCONS', 'REAL', 'SPORTING', 'ROVERS', 'KNIGHTS'],
  };
})(globalThis.NX = globalThis.NX || {});
