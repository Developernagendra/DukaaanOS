export type ProductUnit = 'PCS' | 'PACK' | 'BOX' | 'GM' | 'KG' | 'ML' | 'LTR' | 'DOZEN' | 'METER';

export interface CategoryAttributeField {
  key: string;
  label: { hi: string; en: string };
  placeholder?: { hi: string; en: string };
  type: 'text' | 'select' | 'checkbox' | 'date';
  options?: Array<{ value: string; hi: string; en: string }>;
}

export interface ShopCategoryConfig {
  key: string;
  label: { hi: string; en: string };
  namePlaceholder: { hi: string; en: string };
  skuPlaceholder: string;
  defaultUnit: ProductUnit;
  recommendedUnits: ProductUnit[];
  showExpiryBatch: boolean;
  subcategories: Array<{ en: string; hi: string }>;
  attributes: CategoryAttributeField[];
}

const ALL_UNITS: ProductUnit[] = ['PCS', 'PACK', 'BOX', 'GM', 'KG', 'ML', 'LTR', 'DOZEN', 'METER'];

const SHOP_CATEGORY_CONFIGS: Record<string, ShopCategoryConfig> = {
  'Kirana & Grocery': {
    key: 'Kirana & Grocery',
    label: { hi: 'किराना व राशन', en: 'Kirana & Grocery' },
    namePlaceholder: { hi: 'जैसे: आशीर्वाद आटा 5kg', en: 'e.g. Aashirvaad Atta 5kg' },
    skuPlaceholder: 'e.g. ATT-5KG',
    defaultUnit: 'KG',
    recommendedUnits: ['KG', 'GM', 'LTR', 'ML', 'PACK', 'PCS', 'DOZEN'],
    showExpiryBatch: true,
    subcategories: [
      { en: 'Rice & Dal', hi: 'चावल व दाल' },
      { en: 'Atta & Flour', hi: 'आटा व मैदा' },
      { en: 'Oil & Ghee', hi: 'तेल व घी' },
      { en: 'Snacks & Beverages', hi: 'स्नैक्स व पेय' },
      { en: 'Spices & Masala', hi: 'मसाले' },
      { en: 'Household Essentials', hi: 'घरेलू सामान' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Aashirvaad, Fortune', en: 'e.g. Aashirvaad, Fortune' }, type: 'text' },
      { key: 'weight', label: { hi: 'वज़न / पैक साइज़', en: 'Weight / Pack Size' }, placeholder: { hi: 'जैसे: 1 kg, 500 g', en: 'e.g. 1 kg, 500 g' }, type: 'text' },
      {
        key: 'packType',
        label: { hi: 'पैक प्रकार', en: 'Pack Type' },
        type: 'select',
        options: [
          { value: 'Packaged', hi: 'पैकेट वाला', en: 'Packaged' },
          { value: 'Loose', hi: 'खुला (Loose)', en: 'Loose' },
        ],
      },
    ],
  },

  'Clothing & Apparel': {
    key: 'Clothing & Apparel',
    label: { hi: 'कपड़े की दुकान', en: 'Clothing & Apparel' },
    namePlaceholder: { hi: 'जैसे: कॉटन शर्ट (L)', en: 'e.g. Men Slim Cotton Shirt (L)' },
    skuPlaceholder: 'e.g. SHT-L-BLU',
    defaultUnit: 'PCS',
    recommendedUnits: ['PCS', 'PACK', 'METER', 'BOX'],
    showExpiryBatch: false,
    subcategories: [
      { en: "Men's Wear", hi: 'मेन्स वियर' },
      { en: "Women's Wear", hi: 'विमेन्स वियर' },
      { en: 'Kids Wear', hi: 'किड्स वियर' },
      { en: 'Shirts & T-Shirts', hi: 'शर्ट व टी-शर्ट' },
      { en: 'Jeans & Trousers', hi: 'जींस व पैंट' },
      { en: 'Dresses & Ethnic', hi: 'ड्रेस व एथनिक' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Peter England, Zara', en: 'e.g. brand name' }, type: 'text' },
      { key: 'size', label: { hi: 'साइज़', en: 'Size' }, placeholder: { hi: 'जैसे: S, M, L, XL, 32', en: 'e.g. S, M, L, XL, 32' }, type: 'text' },
      { key: 'colour', label: { hi: 'रंग', en: 'Colour' }, placeholder: { hi: 'जैसे: नीला, काला, सफ़ेद', en: 'e.g. Navy Blue, Black' }, type: 'text' },
      { key: 'fabric', label: { hi: 'कपड़ा (Fabric)', en: 'Fabric' }, placeholder: { hi: 'जैसे: Cotton, Denim, Silk', en: 'e.g. Cotton, Denim, Silk' }, type: 'text' },
      {
        key: 'section',
        label: { hi: 'वर्ग', en: 'Section' },
        type: 'select',
        options: [
          { value: 'Men', hi: 'पुरुष (Men)', en: 'Men' },
          { value: 'Women', hi: 'महिला (Women)', en: 'Women' },
          { value: 'Kids', hi: 'बच्चे (Kids)', en: 'Kids' },
          { value: 'Unisex', hi: 'सभी (Unisex)', en: 'Unisex' },
        ],
      },
    ],
  },

  'Mobile & Electronics': {
    key: 'Mobile & Electronics',
    label: { hi: 'मोबाइल व इलेक्ट्रॉनिक्स', en: 'Mobile & Electronics' },
    namePlaceholder: { hi: 'जैसे: USB-C फास्ट चार्जर 25W', en: 'e.g. USB-C Fast Charger 25W' },
    skuPlaceholder: 'e.g. CHG-25W',
    defaultUnit: 'PCS',
    recommendedUnits: ['PCS', 'BOX', 'PACK'],
    showExpiryBatch: false,
    subcategories: [
      { en: 'Mobile Phones', hi: 'मोबाइल फोन' },
      { en: 'Chargers & Cables', hi: 'चार्जर व केबल' },
      { en: 'Headphones & Audio', hi: 'हेडफोन व ऑडियो' },
      { en: 'Mobile Accessories', hi: 'मोबाइल एक्सेसरीज़' },
      { en: 'Smartwatches', hi: 'स्मार्टवॉच' },
      { en: 'Small Appliances', hi: 'छोटे उपकरण' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Samsung, boAt, Realme', en: 'e.g. Samsung, boAt, Realme' }, type: 'text' },
      { key: 'model', label: { hi: 'मॉडल नंबर', en: 'Model' }, placeholder: { hi: 'जैसे: Galaxy A15 5G', en: 'e.g. Galaxy A15 5G' }, type: 'text' },
      { key: 'warranty', label: { hi: 'वारंटी', en: 'Warranty' }, placeholder: { hi: 'जैसे: 1 Year Brand Warranty', en: 'e.g. 1 Year Brand Warranty' }, type: 'text' },
      { key: 'imeiOrSerial', label: { hi: 'IMEI / सीरियल नंबर', en: 'Serial / IMEI' }, placeholder: { hi: 'यदि लागू हो तो दर्ज करें', en: 'Optional IMEI or serial' }, type: 'text' },
    ],
  },

  'Pharmacy & Medical': {
    key: 'Pharmacy & Medical',
    label: { hi: 'दवाई / मेडिकल स्टोर', en: 'Pharmacy & Medical' },
    namePlaceholder: { hi: 'जैसे: पैरासिटामोल 500mg पत्ता', en: 'e.g. Paracetamol 500mg Strip' },
    skuPlaceholder: 'e.g. MED-P500',
    defaultUnit: 'PACK',
    recommendedUnits: ['PACK', 'BOX', 'PCS', 'ML', 'GM'],
    showExpiryBatch: true,
    subcategories: [
      { en: 'Medicines', hi: 'दवाइयां' },
      { en: 'Healthcare Products', hi: 'हेल्थकेयर उत्पाद' },
      { en: 'Vitamins & Supplements', hi: 'विटामिन व सप्लीमेंट' },
      { en: 'First Aid & Hygiene', hi: 'फर्स्ट एड व स्वच्छता' },
      { en: 'Baby & Mother Care', hi: 'बेबी व मदर केयर' },
      { en: 'Medical Devices', hi: 'मेडिकल उपकरण' },
    ],
    attributes: [
      { key: 'manufacturer', label: { hi: 'निर्माता कंपनी', en: 'Manufacturer' }, placeholder: { hi: 'जैसे: Cipla, Sun Pharma', en: 'e.g. Cipla, Sun Pharma' }, type: 'text' },
      { key: 'composition', label: { hi: 'सॉल्ट / फॉर्मूला', en: 'Composition / Salt' }, placeholder: { hi: 'जैसे: Paracetamol 500mg', en: 'e.g. Paracetamol 500mg' }, type: 'text' },
      { key: 'prescriptionRequired', label: { hi: 'डॉक्टर के पर्चे (Rx) की आवश्यकता', en: 'Prescription Required (Rx)' }, type: 'checkbox' },
      { key: 'regulatoryNote', label: { hi: 'नियामक / शेड्यूल नोट', en: 'Regulatory / Schedule Note' }, placeholder: { hi: 'जैसे: Schedule H / OTC', en: 'e.g. Schedule H / OTC' }, type: 'text' },
    ],
  },

  'Stationery & Books': {
    key: 'Stationery & Books',
    label: { hi: 'स्टेशनरी व किताबें', en: 'Stationery & Books' },
    namePlaceholder: { hi: 'जैसे: क्लासमेट नोटबुक 172 पेज', en: 'e.g. Classmate Notebook 172p' },
    skuPlaceholder: 'e.g. NB-172',
    defaultUnit: 'PCS',
    recommendedUnits: ['PCS', 'PACK', 'BOX', 'DOZEN'],
    showExpiryBatch: false,
    subcategories: [
      { en: 'Books & Textbooks', hi: 'किताबें' },
      { en: 'Notebooks & Registers', hi: 'नोटबुक व रजिस्टर' },
      { en: 'Pens & Pencils', hi: 'पेन व पेंसिल' },
      { en: 'School Supplies', hi: 'स्कूल सामान' },
      { en: 'Art & Craft', hi: 'आर्ट व क्राफ्ट' },
      { en: 'Office Supplies', hi: 'ऑफिस सामान' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड / कंपनी', en: 'Brand' }, placeholder: { hi: 'जैसे: Classmate, Cello', en: 'e.g. Classmate, Cello' }, type: 'text' },
      { key: 'publisher', label: { hi: 'प्रकाशक (Publisher)', en: 'Publisher' }, placeholder: { hi: 'जैसे: NCERT, Arihant', en: 'e.g. NCERT, Arihant' }, type: 'text' },
      { key: 'author', label: { hi: 'लेखक (Author)', en: 'Author' }, placeholder: { hi: 'किताब का लेखक', en: 'Book author name' }, type: 'text' },
      { key: 'isbn', label: { hi: 'ISBN नंबर', en: 'ISBN' }, placeholder: { hi: 'यदि किताब हो तो ISBN', en: 'Optional ISBN' }, type: 'text' },
    ],
  },

  'Footwear & Bags': {
    key: 'Footwear & Bags',
    label: { hi: 'जूते-चप्पल व बैग', en: 'Footwear & Bags' },
    namePlaceholder: { hi: 'जैसे: रनिंग शूज़ UK 8', en: 'e.g. Running Shoes UK 8' },
    skuPlaceholder: 'e.g. SHO-UK8',
    defaultUnit: 'PCS',
    recommendedUnits: ['PCS', 'BOX', 'PACK'],
    showExpiryBatch: false,
    subcategories: [
      { en: 'Shoes', hi: 'जूते' },
      { en: 'Sandals & Heels', hi: 'सैंडल' },
      { en: 'Slippers & Flip-Flops', hi: 'चप्पल' },
      { en: 'Handbags & Wallets', hi: 'हैंडबैग व पर्स' },
      { en: 'School Bags', hi: 'स्कूल बैग' },
      { en: 'Travel Bags', hi: 'ट्रैवल बैग' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Bata, Campus, Wildcraft', en: 'e.g. Bata, Campus, Wildcraft' }, type: 'text' },
      { key: 'size', label: { hi: 'साइज़', en: 'Size' }, placeholder: { hi: 'जैसे: UK 7, 8, 9 या Medium', en: 'e.g. UK 7, 8, 9 or Medium' }, type: 'text' },
      { key: 'colour', label: { hi: 'रंग', en: 'Colour' }, placeholder: { hi: 'जैसे: भूरा, काला', en: 'e.g. Brown, Black' }, type: 'text' },
      { key: 'material', label: { hi: 'मटीरियल', en: 'Material' }, placeholder: { hi: 'जैसे: Leather, Canvas, EVA', en: 'e.g. Leather, Canvas, EVA' }, type: 'text' },
    ],
  },

  'Cosmetics & Beauty': {
    key: 'Cosmetics & Beauty',
    label: { hi: 'कॉस्मेटिक्स व ब्यूटी', en: 'Cosmetics & Beauty' },
    namePlaceholder: { hi: 'जैसे: मैट लिपस्टिक 4.2g', en: 'e.g. Matte Lipstick Rose 4.2g' },
    skuPlaceholder: 'e.g. COS-LIP01',
    defaultUnit: 'PCS',
    recommendedUnits: ['PCS', 'ML', 'GM', 'PACK', 'BOX'],
    showExpiryBatch: true,
    subcategories: [
      { en: 'Skincare', hi: 'स्किनकेयर' },
      { en: 'Makeup', hi: 'मेकअप' },
      { en: 'Haircare', hi: 'हेयरकेयर' },
      { en: 'Fragrances', hi: 'परफ्यूम व डियो' },
      { en: 'Personal Grooming', hi: 'ग्रूमिंग उत्पाद' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Lakme, Nivea, Mamaearth', en: 'e.g. Lakme, Nivea, Mamaearth' }, type: 'text' },
      { key: 'shade', label: { hi: 'शेड / वैरिएंट', en: 'Shade / Variant' }, placeholder: { hi: 'जैसे: Matte Rose, Ivory', en: 'e.g. Matte Rose, Ivory' }, type: 'text' },
      {
        key: 'skinType',
        label: { hi: 'स्किन टाइप', en: 'Skin Type' },
        type: 'select',
        options: [
          { value: 'All Skin Types', hi: 'सभी स्किन टाइप', en: 'All Skin Types' },
          { value: 'Dry', hi: 'रूखी त्वचा (Dry)', en: 'Dry' },
          { value: 'Oily', hi: 'तैलीय त्वचा (Oily)', en: 'Oily' },
          { value: 'Sensitive', hi: 'संवेदनशील (Sensitive)', en: 'Sensitive' },
        ],
      },
    ],
  },

  'Hardware & Electricals': {
    key: 'Hardware & Electricals',
    label: { hi: 'हार्डवेयर व बिजली', en: 'Hardware & Electricals' },
    namePlaceholder: { hi: 'जैसे: 9W LED बल्ब', en: 'e.g. 9W Cool White LED Bulb' },
    skuPlaceholder: 'e.g. LED-9W',
    defaultUnit: 'PCS',
    recommendedUnits: ['PCS', 'METER', 'BOX', 'PACK', 'KG'],
    showExpiryBatch: false,
    subcategories: [
      { en: 'Hand & Power Tools', hi: 'टूल्स व औज़ार' },
      { en: 'Wires & Cables', hi: 'तार व केबल' },
      { en: 'Switches & Sockets', hi: 'स्विच व सॉकेट' },
      { en: 'Pipes & Fittings', hi: 'पाइप व फिटिंग' },
      { en: 'LED Lights & Bulbs', hi: 'LED लाइट व बल्ब' },
      { en: 'Fasteners & Paints', hi: 'नट-बोल्ट व पेंट' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Havells, Anchor, Asian Paints', en: 'e.g. Havells, Anchor' }, type: 'text' },
      { key: 'material', label: { hi: 'मटीरियल', en: 'Material' }, placeholder: { hi: 'जैसे: Copper, PVC, Steel', en: 'e.g. Copper, PVC, Steel' }, type: 'text' },
      { key: 'size', label: { hi: 'साइज़ / गेज', en: 'Size / Gauge' }, placeholder: { hi: 'जैसे: 1.5 mm, 2 inch', en: 'e.g. 1.5 mm, 2 inch' }, type: 'text' },
      { key: 'specifications', label: { hi: 'स्पेसिफिकेशन', en: 'Specifications' }, placeholder: { hi: 'जैसे: 9W, 240V, ISI Certified', en: 'e.g. 9W, 240V, ISI Certified' }, type: 'text' },
    ],
  },

  'Bakery & Dairy': {
    key: 'Bakery & Dairy',
    label: { hi: 'बेकरी व डेयरी', en: 'Bakery & Dairy' },
    namePlaceholder: { hi: 'जैसे: ताज़ा दूध 500ml', en: 'e.g. Fresh Full Cream Milk 500ml' },
    skuPlaceholder: 'e.g. MLK-500',
    defaultUnit: 'PACK',
    recommendedUnits: ['PACK', 'PCS', 'LTR', 'ML', 'KG', 'GM'],
    showExpiryBatch: true,
    subcategories: [
      { en: 'Bread & Buns', hi: 'ब्रेड व बन' },
      { en: 'Cakes & Pastries', hi: 'केक व पेस्ट्री' },
      { en: 'Biscuits & Rusks', hi: 'बिस्कुट व रस्क' },
      { en: 'Milk & Curd', hi: 'दूध व दही' },
      { en: 'Butter, Paneer & Cheese', hi: 'मक्खन, पनीर व चीज़' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'जैसे: Amul, Britannia', en: 'e.g. Amul, Britannia' }, type: 'text' },
      { key: 'weight', label: { hi: 'वज़न / मात्रा', en: 'Quantity / Weight' }, placeholder: { hi: 'जैसे: 500 ml, 400 g', en: 'e.g. 500 ml, 400 g' }, type: 'text' },
      { key: 'mfgDate', label: { hi: 'निर्माण तिथि (Mfg Date)', en: 'Manufacturing Date' }, type: 'date' },
    ],
  },

  'Fruits & Vegetables': {
    key: 'Fruits & Vegetables',
    label: { hi: 'फल व सब्ज़ी', en: 'Fruits & Vegetables' },
    namePlaceholder: { hi: 'जैसे: ताज़ा टमाटर 1kg', en: 'e.g. Fresh Tomatoes 1kg' },
    skuPlaceholder: 'e.g. VEG-TOM',
    defaultUnit: 'KG',
    recommendedUnits: ['KG', 'GM', 'DOZEN', 'PCS', 'PACK'],
    showExpiryBatch: true,
    subcategories: [
      { en: 'Fresh Fruits', hi: 'ताज़े फल' },
      { en: 'Daily Vegetables', hi: 'रोज़ाना की सब्ज़ियां' },
      { en: 'Leafy Greens', hi: 'हरी पत्तेदार सब्ज़ियां' },
      { en: 'Exotic Produce', hi: 'स्पेशल फल-सब्ज़ी' },
    ],
    attributes: [
      {
        key: 'freshness',
        label: { hi: 'ताज़गी स्थिति', en: 'Freshness' },
        type: 'select',
        options: [
          { value: 'Farm Fresh', hi: 'एकदम ताज़ा (Farm Fresh)', en: 'Farm Fresh' },
          { value: 'Daily Stock', hi: 'आज का स्टॉक', en: 'Daily Stock' },
          { value: 'Grade A', hi: 'ग्रेड A', en: 'Grade A' },
        ],
      },
      { key: 'origin', label: { hi: 'उत्पत्ति / मंडी', en: 'Origin / Source' }, placeholder: { hi: 'जैसे: लोकल फार्म', en: 'e.g. Local Farm' }, type: 'text' },
      { key: 'perishableNote', label: { hi: 'भंडारण निर्देश', en: 'Perishable / Storage Note' }, placeholder: { hi: 'जैसे: ठंडी जगह पर रखें', en: 'e.g. Keep refrigerated' }, type: 'text' },
    ],
  },

  'General Store': {
    key: 'General Store',
    label: { hi: 'जनरल स्टोर', en: 'General Store' },
    namePlaceholder: { hi: 'सामान का नाम लिखें', en: 'Enter product name' },
    skuPlaceholder: 'e.g. PRD-001',
    defaultUnit: 'PCS',
    recommendedUnits: ALL_UNITS,
    showExpiryBatch: true,
    subcategories: [
      { en: 'Daily Essentials', hi: 'रोज़ाना का सामान' },
      { en: 'Household Products', hi: 'घरेलू उत्पाद' },
      { en: 'Cleaning Products', hi: 'सफ़ाई उत्पाद' },
      { en: 'Personal Care', hi: 'पर्सनल केयर' },
      { en: 'General Accessories', hi: 'अन्य सामान' },
    ],
    attributes: [
      { key: 'brand', label: { hi: 'ब्रांड', en: 'Brand' }, placeholder: { hi: 'ब्रांड का नाम लिखें', en: 'Enter brand name' }, type: 'text' },
      { key: 'weight', label: { hi: 'साइज़ / मात्रा', en: 'Size / Quantity' }, placeholder: { hi: 'जैसे: 1 Pack, 500 ml', en: 'e.g. 1 Pack, 500 ml' }, type: 'text' },
    ],
  },
};

export function getShopCategoryConfig(shopCategory?: string | null): ShopCategoryConfig {
  if (shopCategory && SHOP_CATEGORY_CONFIGS[shopCategory]) {
    return SHOP_CATEGORY_CONFIGS[shopCategory];
  }
  return SHOP_CATEGORY_CONFIGS['General Store'];
}
