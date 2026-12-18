// Dựa trên server/prisma/data/dishes/{mon-nuoc,mon-man}.mjs của Bếp Nhà.
// Mỗi dòng nguyên liệu gồm tên, lượng cho bốn người và đơn vị.
export const recipes = [
  {
    slug: 'pho-bo',
    title: 'Phở bò',
    aliases: ['phở'],
    highlights: [3, 1],
    ingredients: [
      ['Xương ống bò', 1.5, 'kg'],
      ['Bắp bò', 500, 'g'],
      ['Nạm bò', 300, 'g'],
      ['Bánh phở tươi', 800, 'g'],
      ['Hành tây', 2, 'củ'],
      ['Gừng', 1, 'củ'],
      ['Hồi, quế, thảo quả', 1, 'gói'],
      ['Nước mắm', 3, 'muỗng canh'],
      ['Hành lá, ngò gai, rau thơm', 1, 'bó'],
      ['Chanh, ớt', 1, 'đĩa'],
      ['Nước', 5, 'lít'],
      ['Muối, đường phèn', null, 'vừa ăn'],
    ],
    steps: [
      'Chần xương và thịt bò 5 phút trong nước sôi, vớt ra rửa sạch để nước dùng không bị đục.',
      'Nướng hành tây và gừng cho thơm, đập dập gừng. Rang sơ hồi, quế và thảo quả.',
      'Ninh xương với {5} lít nước, hành, gừng và gói gia vị trong 2,5 giờ. Thường xuyên hớt bọt.',
      'Luộc bắp bò và nạm đến khi chín mềm, vớt ra ngâm nước lạnh rồi thái mỏng.',
      'Nêm nước dùng với nước mắm, muối và đường phèn cho vị thanh ngọt rồi lọc qua rây.',
      'Trụng bánh phở, xếp thịt lên trên, chan nước dùng nóng và ăn kèm rau thơm, chanh ớt.',
    ],
  },
  {
    slug: 'bun-cha',
    title: 'Bún chả',
    aliases: ['Bún chả Hà Nội'],
    highlights: [2, 0],
    ingredients: [
      ['Thịt ba chỉ', 500, 'g'],
      ['Thịt nạc vai xay', 300, 'g'],
      ['Bún rối', 600, 'g'],
      ['Nước mắm', 4, 'muỗng canh'],
      ['Đường', 3, 'muỗng canh'],
      ['Tỏi', 4, 'tép'],
      ['Hành tím', 2, 'củ'],
      ['Chanh', 1, 'quả'],
      ['Ớt', 1, 'quả'],
      ['Rau sống', 1, 'đĩa'],
      ['Dưa góp đu đủ, cà rốt', 150, 'g'],
      ['Tiêu xay', null, 'vừa ăn'],
    ],
    steps: [
      'Thái mỏng ba chỉ. Ướp với một phần nước mắm, đường, tỏi băm và tiêu trong 30 phút.',
      'Trộn nạc vai xay với hành tím băm, nước mắm và tiêu. Vo thành viên rồi ấn hơi dẹt.',
      'Nướng riêng chả viên và ba chỉ trên than hoa hoặc áp chảo đến khi chín, vàng đều hai mặt.',
      'Hòa phần nước mắm và đường còn lại với nước ấm. Thêm nước cốt chanh, tỏi ớt và dưa góp.',
      'Thả chả nóng vào bát nước chấm. Gắp từng ít bún và rau sống ăn cùng chả, dưa góp.',
    ],
  },
  {
    slug: 'com-tam-suon-nuong',
    title: 'Cơm tấm',
    aliases: ['Cơm tấm sườn', 'Cơm tấm sườn nướng'],
    highlights: [0, 1],
    ingredients: [
      ['Gạo tấm', 400, 'g'],
      ['Sườn heo', 600, 'g'],
      ['Trứng gà', 2, 'quả'],
      ['Thịt băm', 100, 'g'],
      ['Nước mắm', 4, 'muỗng canh'],
      ['Mật ong', 2, 'muỗng canh'],
      ['Sả', 2, 'cây'],
      ['Tỏi', 4, 'tép'],
      ['Dưa leo, cà chua, đồ chua', 1, 'đĩa'],
      ['Chanh', 1, 'quả'],
      ['Hành lá', 3, 'nhánh'],
      ['Dầu ăn', 2, 'muỗng canh'],
      ['Tiêu, đường, ớt', null, 'vừa ăn'],
    ],
    steps: [
      'Vo gạo tấm, để ráo rồi nấu với ít nước hơn cơm thường để hạt cơm chín tơi.',
      'Dần nhẹ miếng sườn. Ướp với sả, tỏi băm, nước mắm, mật ong và chút dầu ăn trong 1 giờ.',
      'Nướng sườn trên than hoa hoặc trong lò ở 200 °C. Trở mặt để sườn chín đều và vàng cạnh.',
      'Trộn thịt băm với trứng, nước mắm và tiêu. Hấp cách thủy khoảng 20 phút đến khi chín.',
      'Pha mắm chanh tỏi ớt với đường. Rưới mỡ hành lên cơm, ăn cùng sườn, chả trứng và đồ chua.',
    ],
  },
];

// Món thứ tư đi thẳng tới công thức đầy đủ trên Bếp Nhà.
export const linkedRecipe = { slug: 'banh-xeo', title: 'Bánh xèo' };

function searchKey(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s-]/g, '').replace(/đ/g, 'd');
}

export function findRecipe(text) {
  const key = searchKey(text);
  return [...recipes, linkedRecipe].find(dish =>
    [dish.title, dish.slug, ...(dish.aliases || [])].some(name => searchKey(name) === key),
  );
}

export const recipePath = (recipe) => '/cong-thuc/' + recipe.slug;

export function introSearch(raw) {
  const value = raw.trim().replace(/\s+/g, ' ');
  const dish = findRecipe(value);
  if (dish === linkedRecipe) return { route: recipePath(dish) };
  if (dish) return { dish };
  return { route: '/cong-thuc' + (value ? '?q=' + encodeURIComponent(value) : '') };
}
