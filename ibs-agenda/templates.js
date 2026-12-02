/* القوالب الجاهزة — منقولة حرفياً من أجندات قمة الأعمال العراقية الثالثة (IBS III)
   كل نص ثنائي { ar, en }؛ الحقل الفارغ في لغةٍ ما لا يظهر في الإخراج بتلك اللغة. */
(function (root) {
'use strict';
const T = (ar, en) => ({ ar: ar || '', en: en || '' });
const E = (nameAr, nameEn, roleAr, roleEn, extra) => Object.assign({ t: '', name: T(nameAr, nameEn), role: T(roleAr, roleEn), strong: true }, extra || {});
const G = (labelAr, labelEn, entries, kind) => ({ kind: kind || 'list', label: T(labelAr, labelEn), entries });
const SPK = entries => G('المتحدثون', 'Speakers', entries);
const MOD = (nameAr, nameEn, roleAr, roleEn) => G('يدير الجلسة', 'Moderator', [E(nameAr, nameEn, roleAr, roleEn)], 'moderator');
const PAR = entries => G('المشاركون', 'Participants', entries);
const BY = (ar, en, entries) => G(ar || 'يقدّمه', en || 'Presented by', entries);
const item = (start, end, o) => Object.assign({ type: 'item', start: start || '', end: end || '', startText: T(), hl: false, kicker: T(), title: T(), desc: T(), place: T(), groups: [] }, o || {});
const sector = (lAr, lEn, tAr, tEn, o) => Object.assign({ type: 'sector', label: T(lAr, lEn), title: T(tAr, tEn), sub: T(), hall: T() }, o || {});
const section = (tAr, tEn, blocks, o) => Object.assign({ title: T(tAr, tEn), style: 'plain', hall: T(), blocks }, o || {});

const HANKAWI = ['د. أحمد حنكاوي', 'Dr. Ahmed Hankawi', 'رئيس شركة الاتحاد للمحاماة', 'Chairman, Al-Ittihad Law Firm'];
const TARBOUSH = ['الأستاذ علي الطربوش', 'Mr. Ali Al-Tarboush', 'Public Affairs & External Relations Expert', 'Public Affairs & External Relations Expert'];
const OW = () => BY('يقدّمه', 'Presented by', [E('Oliver Wyman', 'Oliver Wyman', 'الشريك الاستشاري الاستراتيجي', 'Strategic Advisory Partner')]);

const STYLE_DEFAULT = {
  arFont: 'Noto Naskh Arabic', enFont: 'Arial', scale: 100,
  sizes: { top: 10, title: 22, subtitle: 13, band: 11, theme: 14, section: 15, sector: 12.5, time: 13, kicker: 8.5, itemTitle: 12, body: 9.5 },
  colors: { navy: '#0E2744', gold: '#B8902F', teal: '#1B6584', text: '#14243B', muted: '#6B7280', timeBg: '#F1F3F7' },
  showEnSections: true, showEnItems: false, footer: true
};

function day1() {
  return {
    name: 'IBS III — اليوم الأول (البرنامج التفصيلي)',
    lang: 'ar',
    header: { top: T('IBS III  |  BAGHDAD 2026', 'IBS III  |  BAGHDAD 2026'), title: T('قمة الأعمال العراقية الثالثة', 'Iraq Business Summit III'), subtitle: T('البرنامج التفصيلي', 'Detailed Programme') },
    band: [T('اليوم الأول', 'Day One'), T('السبت 5 كانون الأول 2026', 'Saturday, 5 December 2026'), T('فندق موفنبيك – بغداد', 'Mövenpick Hotel, Baghdad')],
    theme: T('القيادات الاقتصادية العليا والحوارات القطاعية', 'High-Level Leadership & Sector Dialogues'),
    footer: T('قمة الأعمال العراقية الثالثة  |  IBS III – بغداد 2026', 'Iraq Business Summit III  |  IBS III – Baghdad 2026'),
    style: Object.assign(JSON.parse(JSON.stringify(STYLE_DEFAULT)), { showEnItems: false }),
    sections: [
      section('الاستقبال والافتتاح الرسمي', 'Registration & Official Opening', [
        item('09:00', '09:30', { title: T('التسجيل واستقبال الوفود والضيوف', 'Registration and Welcome of Delegations and Guests') }),
        item('09:30', '10:00', { title: T('لقاءات كبار الضيوف والشركات والشركاء', 'VIP, Company and Partner Meetings') }),
        item('10:00', '10:30', { hl: true, kicker: T('حفل الافتتاح الرسمي', 'Official Opening Ceremony'), title: T('افتتاح قمة الأعمال العراقية الثالثة', 'Opening of the Iraq Business Summit III'),
          groups: [G('', 'Programme', [
            E('افتتاح القمة', 'Opening of the Summit', '', '', { t: '10:00', strong: false }),
            E('السلام الوطني العراقي', 'Iraqi National Anthem', '', '', { t: '10:05', strong: false }),
            E('كلمة رئيس مجموعة أعمال (EMAAL)', 'Address by the Chairman of EMAAL Group', '', '', { t: '10:10', strong: false }),
            E('كلمة معالي وزير المالية العراقي السيد فالح ساري', 'Address by H.E. Mr. Faleh Al-Sari', '', 'Minister of Finance, Republic of Iraq', { t: '10:15' }),
            E('الإعلان عن إطلاق «البيت العراقي في دافوس» تحت شعار «خارطة الفرص الاستثمارية العراقية في دافوس»', 'Launch of the “Iraqi House in Davos”', '', 'under the theme “Iraq Investment Opportunity Map in Davos”', { t: '10:25' })
          ], 'timed')] })
      ]),
      section('الجلسات القيادية', 'Leadership Sessions', [
        item('10:30', '11:15', { kicker: T('الجلسة الوزارية العليا', 'High-Level Ministerial Session'), title: T('الحوكمة والإصلاح الاقتصادي وأولويات الدولة العراقية', 'Governance, Economic Reform and the Priorities of the Iraqi State'),
          desc: T('كلمات رسمية واستعراض للفرص الاستثمارية والمشاريع الاستراتيجية', 'Official addresses and presentation of investment opportunities and strategic projects'),
          groups: [SPK([
            E('معالي المهندس محمد صاحب الدراجي', 'H.E. Eng. Mohammed Sahib Al-Daraji', 'وزير الاقتصاد الرقمي والحوكمة', 'Minister of Digital Economy and Governance'),
            E('الأستاذ الدكتور يوسف خلف الدنيناوي', 'Prof. Dr. Yousif Khalaf Al-Duneinawi', 'رئيس هيئة المستشارين', 'President of the Advisory Commission'),
            E('الأستاذ عادل الياسري', 'Mr. Adel Al-Yasiri', 'رئيس الهيئة الوطنية للاستثمار', 'Chairman, National Investment Commission'),
            E('الأستاذ الدكتور سمير فخري نعمة الوائلي', 'Prof. Dr. Samir Fakhri Nima Al-Waeli', 'المدير العام لدائرة الإحصاء والأبحاث في البنك المركزي العراقي – يلقي كلمة سعادة محافظ البنك المركزي', 'Director General, Statistics and Research Department, Central Bank of Iraq – delivering the address of H.E. the Governor'),
            E('الأستاذ عبد الله عاتي', 'Mr. Abdullah Ati Abdullah', 'مدير عام الشركة العامة لموانئ العراق', 'Director General, General Company for Ports of Iraq')
          ])] }),
        item('11:15', '12:00', { kicker: T('الجلسة القيادية الاستراتيجية', 'Strategic Leadership Session'), title: T('من المشاريع الوطنية إلى الشراكات الاقتصادية', 'From National Projects to Economic Partnerships'),
          desc: T('كلمات قادة القطاع الخاص واستعراض للفرص والمشاريع والشراكات', 'Addresses by private-sector leaders and presentation of opportunities, projects and partnerships'),
          groups: [SPK([
            E('السيد علي عبد الكريم', 'Mr. Ali Abdulkarim', 'ممثلاً عن مجموعة الرضا القابضة', 'on behalf of RIDA Holding Group'),
            E('الأستاذ زياد الجمل', 'Mr. Ziad Al-Jamal', 'المدير المفوض للمصرف العربي – العراق', 'Managing Director, Arab Bank – Iraq'),
            E('الأستاذ علي شماره', 'Mr. Ali Shamara', 'رئيس مجموعة IVI القابضة', 'Chairman, IVI Holding'),
            E('السيد مهدي الموسوي', 'Mr. Mahdi Al-Mousawi', 'رئيس مجموعة RQC القابضة', 'Chairman, RQC Holding Group'),
            E('السيد ياسر صبري رؤوف', 'Mr. Yaser Sabri Raouf', 'رئيس شركة الحمراء للتأمين', 'Chairman, Al Hamraa Insurance'),
            E('السيد أليساندرو تريكامو', 'Mr. Alessandro Tricamo', 'شريك في Oliver Wyman – الشريك الاستشاري الاستراتيجي', 'Partner, Oliver Wyman – Strategic Advisory Partner')
          ]), MOD(...HANKAWI)] })
      ]),
      section('الجلسات القطاعية الاستراتيجية', 'Strategic Sector Sessions', [
        sector('القطاع الأول', 'SECTOR I', 'النفط والغاز والطاقة واقتصاديات الكربون', 'Oil, Gas, Energy and Carbon Economics'),
        item('12:00', '12:30', { kicker: T('الجلسة الوزارية للطاقة', 'Ministerial Energy Session'), title: T('مستقبل قطاع الطاقة العراقي والسياسات الوطنية واقتصاديات الكربون', "The Future of Iraq's Energy Sector, National Policies and Carbon Economics"),
          groups: [SPK([
            E('الأستاذ نصير عزيز جبار', 'Mr. Naseer Aziz Jabbar', 'وكيل وزارة النفط لشؤون الاستخراج', 'Deputy Minister of Oil for Upstream Affairs'),
            E('الأستاذ عبد الحمزة هادي', 'Mr. Abdulhamza Hadi', 'مستشار وزارة الكهرباء', 'Advisor, Ministry of Electricity'),
            E('الأستاذ محمد ياسين', 'Mr. Mohammed Yaseen', 'رئيس شركة نفط الوسط', 'Director General, Midland Oil Company'),
            E('د. حيدر الدراجي', 'Dr. Hayder Aldarraji', 'الشركة العامة لاقتصاديات الكاربون', 'Director General, General Company for Carbon Economics (GCCE)'),
            E('مجموعة البلال', '', '', ''),
            E('مجموعة KEPPT Energies', 'KEPPT Energies', '', '')
          ])] }),
        item('12:30', '13:15', { kicker: T('الجلسة الاستراتيجية للطاقة', 'Strategic Energy Session'), title: T('الشراكات والاستثمار في قطاع الطاقة', 'Partnerships and Investment in the Energy Sector'),
          groups: [SPK([
            E('د. حيدر الدراجي', 'Dr. Hayder Aldarraji', 'رئيس شركة اقتصاديات الكربون', 'Head, Carbon Economics Company'),
            E('السيدة نور صباح الشمري', 'Ms. Noor Sabah Al-Shammari', 'Managing Partner & Group CFO – SAPCO', 'Managing Partner & Group CFO, SAPCO'),
            E('السيد مهدي الموسوي', 'Mr. Mahdi Al-Mousawi', 'رئيس مجلس إدارة شركة RQC', 'Chairman of the Board, RQC'),
            E('السيدة دنيا الجلبي', 'Ms. Dunia Chalabi', 'Country Chair – TotalEnergies Iraq', 'Country Chair, TotalEnergies Iraq'),
            E('الأستاذ سلوان داوود', 'Mr. Salwan Dawood', 'الشركة المتحدة الوطنية لإنتاج الطاقة النظيفة', 'United National Company for Clean Energy Production'),
            E('السيد جورج كرم', 'Mr. George Karam', 'شركة الحمراء للتأمين – تأمين قطاع الطاقة', 'Al Hamraa Insurance – Energy Insurance')
          ]), MOD('الأستاذ بشار الحلبي', 'Mr. Bashar Al-Halabi', 'مستشار أول لشؤون الطاقة – المكتب التنفيذي لمجموعة أدنوك', 'Senior Energy Advisor, Executive Office, ADNOC Group')] }),
        sector('القطاع الثاني', 'SECTOR II', 'الجمارك ونظام الأسيكودا (ASYCUDA)', 'Customs and the ASYCUDA System'),
        item('13:15', '13:45', { kicker: T('الجلسة القطاعية', 'Sector Session'), title: T('تحديث المنظومة الجمركية العراقية: نظام الأسيكودا والاقتصاد العراقي', 'Modernising Iraqi Customs: The ASYCUDA System and the Iraqi Economy'),
          groups: [G('المتحدثون', 'Speaker', [E('الأستاذ ثامر قاسم', 'Mr. Thamer Qasim Dawood', 'رئيس الهيئة العامة للجمارك', 'Director General, General Commission of Customs')]), MOD(...HANKAWI)] }),
        item('13:45', '14:00', { kicker: T('طاولة مستديرة مغلقة – بالتوازي', 'Closed Roundtable – in parallel'), place: T('قاعة الاجتماعات الخاصة', 'Private Meeting Room'), title: T('جلسة فنية حول نظام الأسيكودا', 'Technical Session on the ASYCUDA System'),
          groups: [PAR([E('مؤتمر الأمم المتحدة للتجارة والتنمية (الأونكتاد)', 'United Nations Conference on Trade and Development (UNCTAD)'), E('شركات التكنولوجيا والخدمات اللوجستية', 'Technology and logistics companies')])] }),
        item('13:45', '14:00', { title: T('استراحة', 'Coffee Break') }),
        sector('القطاع الثالث', 'SECTOR III', 'المصارف والقطاع المالي', 'Banking and Financial Services'),
        item('14:00', '14:15', { kicker: T('العرض الاستراتيجي', 'Strategic Presentation'), title: T('الحوكمة المالية والإصلاح المؤسسي في القطاع المصرفي', 'Financial Governance and Institutional Reform in the Banking Sector'), groups: [OW()] }),
        item('14:15', '14:45', { kicker: T('الجلسة القطاعية الأولى', 'Sector Session I'), title: T('مستقبل المصارف والحوكمة المالية في العراق', 'The Future of Banking and Financial Governance in Iraq'),
          groups: [SPK([
            E('د. مازن صباح أحمد', 'Dr. Mazen Sabah Ahmed', 'رئيس هيئة الأوراق المالية', 'Chairman, Iraq Securities Commission'),
            E('الأستاذ طه عبد السلام', 'Mr. Taha Abdulsalam', 'رئيس سوق العراق للأوراق المالية', 'Iraq Stock Exchange'),
            E('الأستاذ عبد الله النعيمي', 'Mr. Abdulla Al Nuaimi', 'سوق أبوظبي للأوراق المالية – منصة تبادل', 'Abu Dhabi Securities Exchange – Tabadul Platform'),
            E('الأستاذ وسيم الجزراوي', 'Mr. Waseem Al-Jazrawi', 'رئيس شركة الكرمل للأوراق المالية', 'Chairman, Al-Karmel Securities')
          ]), MOD('الأستاذ وضاح طه', 'Mr. Waddah Taha', 'عضو المجلس الاستشاري في معهد CISI', 'Advisory Council Member, CISI')] }),
        item('14:45', '15:15', { kicker: T('الجلسة القطاعية الثانية', 'Sector Session II'), title: T('حوار القطاع المصرفي', 'Banking Sector Dialogue'),
          desc: T('كلمة الشريك الاستراتيجي: الأستاذ زياد الجمل – المدير المفوض للمصرف العربي – العراق', 'Opening address by the Strategic Partner: Mr. Ziad Al-Jamal, Managing Director, Arab Bank – Iraq'),
          groups: [SPK([
            E('السيد ضرغام موسى جواد', 'Mr. Dirgham Musa Jawad', 'مدير الرقابة على المؤسسات المالية غير المصرفية – البنك المركزي العراقي', 'Director of Non-Bank Financial Institutions Supervision, Central Bank of Iraq'),
            E('الأستاذ زياد الجمل', 'Mr. Ziad Al-Jamal', 'المدير المفوض للمصرف العربي – العراق', 'Managing Director, Arab Bank – Iraq'),
            E('د. علي علوان', 'Dr. Ali Al-Alwan', 'رئيس مصرف TBI', 'Chairman, Trade Bank of Iraq (TBI)'),
            E('الأستاذ حسان إبراهيم الزيود', 'Mr. Hassan Ibrahim Al-Zyoud', 'مدير دائرة الشركات الكبيرة – مصرف NBI', 'Head of Large Corporates, National Bank of Iraq (NBI)'),
            E('الأستاذ علي البنا', 'Mr. Ali Al-Banna', 'المدير المفوض لمصرف المستشار', 'Managing Director, Al-Mustashar Bank'),
            E('PwC', 'PwC', 'الشريك الاستراتيجي للمعرفة', 'Strategic Knowledge Partner')
          ]), MOD('الأستاذ علي طارق', 'Mr. Ali Tariq', 'مدير رابطة المصارف العراقية', 'Executive Director, Iraqi Private Banks League')] }),
        item('15:15', '16:15', { kicker: T('طاولة مستديرة مغلقة – بالتوازي', 'Closed Roundtable – in parallel'), place: T('قاعة الاجتماعات (2)', 'Meeting Room 2'),
          title: T('هيئة الأوراق المالية وأعضاء السوق: مستقبل المصارف والحوكمة المالية في العراق', 'Securities Commission and Market Members: The Future of Banking and Financial Governance in Iraq'),
          groups: [PAR([
            E('البنك المركزي العراقي', 'Central Bank of Iraq', 'السيد ضرغام موسى جواد – مدير الرقابة على المؤسسات المالية غير المصرفية', 'Mr. Dirgham Musa Jawad, Director of Non-Bank Financial Institutions Supervision'),
            E('هيئة الأوراق المالية', 'Iraq Securities Commission'), E('سوق العراق للأوراق المالية', 'Iraq Stock Exchange'),
            E('سوق أبوظبي للأوراق المالية / منصة تبادل', 'Abu Dhabi Securities Exchange / Tabadul Platform'), E('شركة الكرمل للأوراق المالية', 'Al-Karmel Securities'),
            E('مصرف TBI', 'Trade Bank of Iraq (TBI)'), E('المصرف الأهلي', 'National Bank of Iraq'), E('المصرف العربي', 'Arab Bank'), E('مصرف المستشار', 'Al-Mustashar Bank'),
            E('البنك الدولي', 'World Bank'), E('صندوق النقد الدولي', 'International Monetary Fund'),
            E('البنك الأوروبي لإعادة الإعمار والتنمية (EBRD)', 'European Bank for Reconstruction and Development (EBRD)'), E('Oliver Wyman', 'Oliver Wyman'), E('PwC', 'PwC')
          ])] }),
        sector('القطاع الرابع', 'SECTOR IV', 'البناء والتطوير والمدن الصناعية', 'Construction, Development and Industrial Cities'),
        item('15:15', '15:35', { kicker: T('الكلمات الوزارية', 'Ministerial Addresses'), title: T('الصناعة والاستثمار والشراكات الإقليمية', 'Industry, Investment and Regional Partnerships'),
          groups: [SPK([
            E('معالي الأستاذ محمد نوري', 'H.E. Mr. Mohammed Nouri', 'وزير الصناعة والمعادن العراقي', 'Minister of Industry and Minerals, Republic of Iraq'),
            E('معالي الأستاذ يعرب القضاة', 'H.E. Eng. Yarub Qudah', 'وزير الصناعة والتجارة والتموين – المملكة الأردنية الهاشمية', 'Minister of Industry, Trade and Supply, Hashemite Kingdom of Jordan'),
            E('سعادة سفير جمهورية ألمانيا الاتحادية لدى بغداد', 'H.E. the Ambassador of the Federal Republic of Germany to Iraq')
          ])] }),
        item('15:35', '15:45', { kicker: T('العروض الاستراتيجية للشركاء', 'Strategic Partner Presentations'), title: T('عروض الشركاء الاستراتيجيين', 'Strategic Partner Presentations'),
          groups: [BY('يقدّمها', 'Presented by', [
            E('مجموعة الرضا القابضة – عرض تنفيذي', 'RIDA Holding Group – Executive Presentation', 'الأستاذ مهدي عبد الكريم – المدير المفوض لشركة الديار العقارية', 'Mr. Mahdi Abdulkarim, Managing Director, Al-Diyar Real Estate'),
            E('مجموعة IVI القابضة – العرض الاستراتيجي', 'IVI Holding – Strategic Presentation', 'الأستاذ محمد العواد – Deputy CEO', 'Mr. Mohammed Al-Awad, Deputy CEO')
          ])] }),
        item('15:45', '16:15', { kicker: T('الجلسة القيادية القطاعية', 'Sector Leadership Session'), title: T('مجموعات الاستثمار: من التطوير العقاري إلى المدن الصناعية', 'Investment Groups: From Real Estate Development to Industrial Cities'),
          groups: [SPK([
            E('المهندس إبراهيم التميمي', 'Eng. Ibrahim Al-Tamimi', 'شركة الغدير للاستثمار والتطوير العقاري – مجموعة الرضا', 'Al-Ghadeer Investment & Real Estate Development – RIDA Group'),
            E('مجموعة IVI القابضة', 'IVI Holding'), E('الهيئة الوطنية للاستثمار', 'National Investment Commission'),
            E('الأستاذ أنس هاشم', 'Mr. Anas Hashim', 'رئيس هيئة المدن الصناعية', 'Chairman, Industrial Cities Authority'),
            E('الأستاذ محمد محمود – عرض تقديمي', 'Mr. Mohammed Mahmoud – Presentation', 'Health & Safety Manager – Bazian Power Plant', 'Health & Safety Manager, Bazian Power Plant')
          ]), MOD('الأستاذ هشام الهاشمي', 'Mr. Hisham Al-Hashimi', '', '')] }),
        sector('القطاع الخامس', 'SECTOR V', 'الاتصالات والتكنولوجيا والتحول الرقمي', 'Telecommunications, Technology and Digital Transformation'),
        item('16:15', '16:30', { kicker: T('الكلمات الافتتاحية', 'Opening Addresses'), title: T('مستقبل الاتصالات والبنية التحتية الرقمية في العراق', 'The Future of Telecommunications and Digital Infrastructure in Iraq'),
          groups: [SPK([
            E('الأستاذ طارق الجبوري', 'Mr. Tariq Al-Jubouri', 'المدير التنفيذي لمصرف FIB – كلمة قيادية للراعي البلاتيني', 'Chief Executive, FIB – Platinum Sponsor Keynote'),
            E('الأستاذ يسري يونس', 'Mr. Yousri Younis', 'كلمة مجموعة SCG', 'SCG Group Address'),
            E('د. بلاسم الجنابي', 'Dr. Balasim Al-Janabi', 'هيئة الإعلام والاتصالات', 'Communications and Media Commission (CMC)')
          ])] }),
        item('16:30', '17:00', { kicker: T('جلسة حوارية', 'Panel Discussion'), title: T('شركات الاتصالات والتكنولوجيا', 'Telecommunications and Technology Companies'),
          groups: [SPK([
            E('د. بسام الزيدي', 'Dr. Bassam Al-Zaidi', 'الوكيل الفني لوزارة الاتصالات', 'Technical Deputy Minister, Ministry of Communications'),
            E('الأستاذ عز الدين الحكيم', 'Mr. Ezeddin Al Hakim', 'المؤسس والرئيس التنفيذي – شركة سويبت (Swibit)', 'Founder & Chief Executive Officer, Swibit'),
            E('Ms. Nivine Khazem', 'Ms. Nivine Khazem', 'Territory Manager – Fortinet', 'Territory Manager, Fortinet'),
            E('Mr. Haidar Abdeljabbar', 'Mr. Haidar Abdeljabbar', 'Country Manager – Nokia Iraq', 'Country Manager, Nokia Iraq')
          ]), MOD('الأستاذ زيد فرحان', 'Mr. Zaid Farhan', '', '')] }),
        sector('القطاع السادس', 'SECTOR VI', 'النقل وطريق التنمية والخدمات اللوجستية', 'Transport, the Development Road and Logistics'),
        item('17:00', '17:10', { kicker: T('العرض الاستراتيجي', 'Strategic Presentation'), title: T('طريق التنمية ومستقبل الربط التجاري واللوجستي في العراق', 'The Development Road and the Future of Trade and Logistics Connectivity in Iraq'), groups: [OW()] }),
        item('17:10', '17:20', { kicker: T('الجلسة القيادية العليا', 'Senior Leadership Session'), title: T('طريق التنمية والنقل والربط الاقتصادي الإقليمي', 'The Development Road, Transport and Regional Economic Connectivity'),
          groups: [SPK([
            E('معالي وزير النقل العراقي', 'H.E. the Minister of Transport, Republic of Iraq'),
            E('الأستاذ عبد الله عاتي', 'Mr. Abdullah Ati Abdullah', 'رئيس الشركة العامة لموانئ العراق', 'Director General, General Company for Ports of Iraq'),
            E('السيد عمر فتح الله', 'Mr. Omar Fathalla', 'Oliver Wyman – الشريك الاستراتيجي', 'Oliver Wyman – Strategic Partner')
          ]), MOD(...TARBOUSH)] }),
        item('17:20', '17:30', { kicker: T('الجلسة الاستراتيجية', 'Strategic Session'), title: T('منظومة النقل المتكاملة', 'An Integrated Transport System'),
          groups: [SPK([
            E('السيد مرتضى كريم الشحماني', 'Mr. Murtadha Kareem Al-Shahmani', 'مدير عام الشركة العامة للنقل البري', 'Director General, General Company for Land Transport'),
            E('رئيس المهندسين البحريين أحمد جاسم الأسدي', 'Chief Marine Engineer Ahmed Jassim Al-Asadi', 'مدير عام الشركة العامة للنقل البحري', 'Director General, General Company for Maritime Transport'),
            E('المهندس محمد حبيب جبر', 'Eng. Mohammed Habib Jabr', 'مدير عام الشركة العامة لسكك حديد العراق', 'Director General, Iraqi Republic Railways Company'),
            E('سلطة الطيران المدني', 'Iraqi Civil Aviation Authority'),
            E('السيد عوده قموه', 'Mr. Odeh Qamouh', 'شركة الحمراء للتأمين – قطاع التأمين', 'Al Hamraa Insurance – Insurance Sector')
          ]), MOD(...TARBOUSH)] })
      ]),
      section('الجلسة التنفيذية', 'Executive Session', [
        item('17:30', '18:00', { hl: true, kicker: T('الجلسة التنفيذية', 'Executive Session'), title: T('من بغداد إلى دافوس: التعاون والشراكات الدولية', 'From Baghdad to Davos: International Cooperation and Partnerships'),
          desc: T('خارطة الطريق للشراكات الدولية من بغداد إلى دافوس', 'Roadmap for international partnerships from Baghdad to Davos'),
          groups: [SPK([E('كلمات قيادات مجموعة أعمال (EMAAL)', 'Leadership of EMAAL Group')])] })
      ]),
      section('المأدبة الرسمية والختام', 'Official Dinner & Closing', [
        item('18:00', '19:00', { title: T('مأدبة العمل الرسمية ولقاءات الشركاء والوفود', 'Official Dinner and Partner and Delegation Meetings') }),
        item('19:00', '', { title: T('ختام أعمال اليوم الأول', 'Close of Day One') })
      ])
    ]
  };
}

function day2() {
  const gold = (start, end, o) => item(start, end, Object.assign({ hl: true }, o));
  return {
    name: 'IBS III — اليوم الثاني (THE HOUSE)',
    lang: 'ar',
    header: { top: T("THE HOUSE  |  STRATEGIC PARTNERS' CONFERENCES", "THE HOUSE  |  STRATEGIC PARTNERS' CONFERENCES"), title: T('مؤتمرات الشركاء الاستراتيجيين', "Strategic Partners' Conferences"), subtitle: T('قمة الأعمال العراقية الثالثة – IBS III', 'Iraq Business Summit III – IBS III') },
    band: [T('اليوم الثاني', 'Day Two'), T('الأحد 6 كانون الأول 2026', 'Sunday, 6 December 2026'), T('فندق موفنبيك – بغداد', 'Mövenpick Hotel, Baghdad')],
    theme: T('', ''),
    footer: T('THE HOUSE  |  مؤتمرات الشركاء الاستراتيجيين — قمة الأعمال العراقية الثالثة', "THE HOUSE  |  Strategic Partners' Conferences — Iraq Business Summit III"),
    style: Object.assign(JSON.parse(JSON.stringify(STYLE_DEFAULT)), { showEnItems: true }),
    sections: [
      section('مؤتمر الشريك الاستراتيجي لاقتصاديات الكاربون والاقتصاد الأخضر', 'Carbon Economics & Green Economy Strategic Partners Conference', [
        gold('09:00', '09:30', { kicker: T('الافتتاح', 'Opening'), title: T('مراسم افتتاح بيت اقتصاديات الكاربون', 'Opening Ceremony'),
          groups: [G('الكلمات', 'Addresses', [
            E('كلمة افتتاح القمة', 'Opening Address of the Summit', 'معالي وزيرة البيئة د. سروى عبد الواحد المحترمة', 'H.E. Dr. Sarwa Abdul-Wahid, Minister of Environment'),
            E('كلمة المدير العام للشركة العامة لاقتصاديات الكاربون', 'Address by the Director General, General Company for Carbon Economics')
          ])] }),
        gold('09:30', '10:00', { kicker: T('التوقيع', 'Signing'), title: T('مراسم توقيع العقود ومذكرات التفاهم والمبادرات التنفيذية', 'Signing of Contracts, MoUs and Executive Initiatives'),
          groups: [
            G('العقود', 'Contracts', [
              E('أولاً: توقيع عقد مشاركة مع شركة Morgan Hughes Energy (MHE)', 'First: Partnership agreement with Morgan Hughes Energy (MHE)', 'الولايات المتحدة الأمريكية', 'United States of America'),
              E('ثانياً: توقيع عقد مشاركة مع شركة كاربون AI', 'Second: Partnership agreement with Carbon AI', 'كندا', 'Canada')
            ]),
            G('التفويض والتراخيص ومذكرات التفاهم', 'Authorization, Licences and MoUs', [
              E('توقيع تفويض (Letter of Authorization)', 'Signing of a Letter of Authorization', 'من قبل معالي وزيرة البيئة العراقية د. سروى عبد الواحد', 'by H.E. the Iraqi Minister of Environment, Dr. Sarwa Abdul-Wahid'),
              E('منح تراخيص العمل في مجال القياس والمراقبة والتحقق (MRV)', 'Granting of Measurement, Reporting and Verification (MRV) work licences'),
              E('منح تراخيص العمل في مجال القياس والمراقبة والتحقق لشركة GREENIPATH', 'Granting of MRV work licences to GREENIPATH'),
              E('توقيع مذكرات تفاهم مع شركة البلال العراقية', 'Signing of MoUs with Al-Bilal Iraqi Company')
            ]),
            G('وفد GREENIPATH', 'GREENIPATH Delegation', [
              E('Mr. Chahid Malsagov', 'Mr. Chahid Malsagov', 'المدير الإداري', 'Managing Director'),
              E('Mr. Wallace Wang', 'Mr. Wallace Wang', 'الرئيس التنفيذي للتطوير', 'Chief Development Officer')
            ])
          ] }),
        item('10:00', '10:30', { kicker: T('جلسة حوارية', 'Dialogue Session'), title: T('الجلسة الحوارية التنفيذية', 'Executive Dialogue Session'),
          groups: [SPK([E('Mr. Wallace Wang', 'Mr. Wallace Wang', 'الرئيس التنفيذي للتطوير – شركة GREENIPATH', 'Chief Development Officer – GREENIPATH')])] }),
        item('10:30', '10:45', { kicker: T('عرض المشاريع', 'Projects Presentation'), title: T('جلسة عرض المشاريع والمبادرات التنفيذية', 'Presentation of Projects and Executive Initiatives') }),
        item('10:45', '', { kicker: T('الختام', 'Closing'), title: T('ختام أعمال بيت اقتصاد الكاربون وتوديع الضيوف', 'Closing of the Carbon Economics House and Farewell to Guests') })
      ], { style: 'banner', hall: T('القاعة: الوزارية', 'Venue: Ministerial Hall') }),
      section('مؤتمرات الشركاء الاستراتيجيين — THE HOUSE', "Strategic Partners' Conferences — THE HOUSE", [
        sector('THE HOUSE I', 'THE HOUSE I', 'مجموعة الرضا القابضة', 'RIDA Holding Group', { sub: T('', 'RIDA HOLDING GROUP STRATEGIC PARTNERS CONFERENCE'), hall: T('القاعة: الاستراتيجية', 'Venue: Strategic Hall') }),
        gold('12:00', '14:00', { kicker: T('مؤتمر الشريك الاستراتيجي', 'Strategic Partner Conference'), title: T('مؤتمر الشريك الاستراتيجي لمجموعة الرضا القابضة', 'RIDA Holding Group Strategic Partners Conference') }),
        sector('PwC', 'PwC', 'ورشة عمل القطاع المصرفي والمالي', 'Banking & Financial Sector Workshop', { sub: T('', 'PwC WORKSHOP SESSION · BANKING & FINANCIAL SECTOR'), hall: T('القاعة: الوسطى', 'Venue: Middle Hall') }),
        gold('14:00', '16:00', { kicker: T('ورشة عمل', 'Workshop'), title: T('ورشة عمل PwC – القطاع المصرفي والمالي', 'PwC Workshop Session – Banking & Financial Sector') }),
        sector('RQC HOUSE', 'RQC HOUSE', 'الشريك الاستراتيجي لقطاع الطاقة', 'Energy Sector Strategic Partner', { sub: T('', 'RQC HOUSE · ENERGY SECTOR STRATEGIC PARTNER — GRAND HALL'), hall: T('القاعة: الكبرى', 'Venue: Grand Hall') }),
        gold('14:00', '16:00', { kicker: T('الشريك الاستراتيجي لقطاع الطاقة', 'Energy Sector Strategic Partner'), title: T('افتتاح RQC HOUSE – الشريك الاستراتيجي لقطاع الطاقة', 'Opening of RQC HOUSE – Energy Sector Strategic Partner'),
          desc: T('الجلسات الحوارية الخاصة بشريك قطاع الطاقة', 'Dialogue sessions of the Energy Sector Partner') })
      ]),
      section('اجتماعات الأعمال والختام', 'B2B Meetings & Closing', [
        item('', '', { startText: T('بالتوازي', 'In parallel'), kicker: T('طوال اليوم', 'All day'), title: T('اجتماعات الشركات والشركاء (B2B)', 'B2B Meetings') }),
        gold('17:00', '', { kicker: T('الختام', 'Closing'), title: T('ختام أعمال القمة', 'Close of the Summit'), desc: T('الأحد 6 كانون الأول 2026', 'Sunday, 6 December 2026') })
      ])
    ]
  };
}

function blank() {
  return {
    name: 'أجندة جديدة',
    lang: 'ar',
    header: { top: T('IBS  |  BAGHDAD', 'IBS  |  BAGHDAD'), title: T('عنوان الفعالية', 'Event Title'), subtitle: T('البرنامج التفصيلي', 'Detailed Programme') },
    band: [T('اليوم الأول', 'Day One'), T('', ''), T('', '')],
    theme: T('', ''),
    footer: T('', ''),
    style: JSON.parse(JSON.stringify(STYLE_DEFAULT)),
    sections: [section('القسم الأول', 'First Section', [item('09:00', '09:30', { title: T('التسجيل واستقبال الضيوف', 'Registration and Welcome of Guests') })])]
  };
}

const TEMPLATES = [
  { id: 'day1', name: 'قالب اليوم الأول — البرنامج التفصيلي (قطاعات وجلسات)', make: day1 },
  { id: 'day2', name: 'قالب اليوم الثاني — THE HOUSE (مؤتمرات الشركاء والقاعات)', make: day2 },
  { id: 'blank', name: 'أجندة فارغة', make: blank }
];
const api = { TEMPLATES, STYLE_DEFAULT, T, newItem: () => item('', ''), newSector: () => sector('القطاع', 'SECTOR', '', ''), newSection: () => section('', '', []),
  newGroup: () => G('المتحدثون', 'Speakers', []), newEntry: () => E('', '', '', '', { strong: true }) };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IBSTemplates = api;
})(this);
