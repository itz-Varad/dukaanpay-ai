import type { AppLanguage } from '../types';

export interface Translations {
  disclaimer: string;
  navOverview: string;
  navScan: string;
  navApprovals: string;
  navMiniPo: string;
  navProof: string;
  navLanding: string;
  roleOwner: string;
  roleStaff: string;
  privacyOn: string;
  privacyOff: string;
  reveal10s: string;
  hideNow: string;
  lockScreen: string;
  lightMode: string;
  darkMode: string;
  uiLanguage: string;
  kpiProtected: string;
  kpiHeld: string;
  kpiPaid: string;
  kpiBudget: string;
  recentInvoices: string;
  statusClear: string;
  statusFlagged: string;
  statusPaid: string;
  statusApproved: string;
  statusRejected: string;
  statusPaying: string;
  statusFailed: string;
  statusReceived: string;
  statusExtracted: string;
  scanUploadTitle: string;
  approveAndPay: string;
  reject: string;
  ownerOnlyBanner: string;
  saveMiniPo: string;
  runBenchmark: string;
  verifyIntegrity: string;
  exportCsv: string;
  resetDemo: string;
}

export const I18N: Record<AppLanguage, Translations> = {
  EN: {
    disclaimer: 'SANDBOX DEMO · 100% Synthetic EN/HI/MR Data · No Real Personal Data or Real Payments',
    navOverview: 'Overview',
    navScan: 'Scan & Attack Lab',
    navApprovals: 'Approval Queue',
    navMiniPo: 'Mini-PO Hub',
    navProof: 'Proof & Audit',
    navLanding: 'Overview Hero',
    roleOwner: 'Owner Mode',
    roleStaff: 'Staff (Locked)',
    privacyOn: 'Privacy Blur On',
    privacyOff: 'Privacy Blur Off',
    reveal10s: 'Reveal (10s)',
    hideNow: 'Blur Now',
    lockScreen: 'Lock Screen',
    lightMode: 'Light',
    darkMode: 'Dark',
    uiLanguage: 'UI Language',
    kpiProtected: 'Amount Protected',
    kpiHeld: 'Held for Review',
    kpiPaid: 'Auto-Cleared / Paid',
    kpiBudget: 'Weekly Budget',
    recentInvoices: 'Recent Invoices',
    statusClear: 'Cleared',
    statusFlagged: 'Held for Review',
    statusPaid: 'Paid (Sandbox)',
    statusApproved: 'Approved',
    statusRejected: 'Rejected',
    statusPaying: 'Paying',
    statusFailed: 'Failed',
    statusReceived: 'Received',
    statusExtracted: 'Extracted',
    scanUploadTitle: 'Upload Supplier Invoice (PDF, PNG, JPG, TXT)',
    approveAndPay: 'Approve & Pay',
    reject: 'Reject Bill',
    ownerOnlyBanner: 'Owner Only — Server RBAC HTTP 403',
    saveMiniPo: 'Save as Open Mini-PO',
    runBenchmark: 'Run 18-Invoice EN/HI/MR Fault Benchmark',
    verifyIntegrity: 'Verify Integrity',
    exportCsv: 'Export CSV',
    resetDemo: 'Reset Demo Data',
  },
  HI: {
    disclaimer: 'सैंडबॉक्स डेमो · 100% सिंथेटिक EN/HI/MR डेटा · कोई असली व्यक्तिगत डेटा या असली भुगतान नहीं',
    navOverview: 'डैशबोर्ड',
    navScan: 'स्कैन व टेस्ट लैब',
    navApprovals: 'मंजूरी कतार',
    navMiniPo: 'मिनी-पीओ हब',
    navProof: 'प्रूफ व ऑडिट',
    navLanding: 'होम पेज',
    roleOwner: 'मालिक मोड',
    roleStaff: 'स्टाफ (लॉक)',
    privacyOn: 'गोपनीयता ब्लर चालू',
    privacyOff: 'गोपनीयता ब्लर बंद',
    reveal10s: 'दिखाएं (10s)',
    hideNow: 'अभी छुपाएं',
    lockScreen: 'स्क्रीन लॉक',
    lightMode: 'लाइट',
    darkMode: 'डार्क',
    uiLanguage: 'भाषा',
    kpiProtected: 'सुरक्षित राशि',
    kpiHeld: 'समीक्षा के लिए रोका',
    kpiPaid: 'ऑटो-पेड / भुगतान',
    kpiBudget: 'साप्ताहिक बजट',
    recentInvoices: 'हाल के बिल',
    statusClear: 'सत्यापित',
    statusFlagged: 'समीक्षा हेतु रोका',
    statusPaid: 'भुगतान पूर्ण',
    statusApproved: 'मंजूर',
    statusRejected: 'अस्वीकृत',
    statusPaying: 'भुगतान जारी',
    statusFailed: 'विफल',
    statusReceived: 'प्राप्त',
    statusExtracted: 'एक्सट्रैक्टेड',
    scanUploadTitle: 'सप्लायर बिल अपलोड करें (PDF, PNG, JPG, TXT)',
    approveAndPay: 'मंजूर करें व भुगतान करें',
    reject: 'बिल अस्वीकार करें',
    ownerOnlyBanner: 'केवल मालिक के लिए — Server RBAC HTTP 403',
    saveMiniPo: 'ओपन मिनी-पीओ सहेजें',
    runBenchmark: '18-बिल EN/HI/MR बेंचमार्क चलाएं',
    verifyIntegrity: 'चेन जांचें',
    exportCsv: 'CSV निर्यात',
    resetDemo: 'डेमो रीसेट करें',
  },
  MR: {
    disclaimer: 'सँडबॉक्स डेमो · १००% सिंथेटिक EN/HI/MR डेटा · कोणताही खरा वैयक्तिक डेटा किंवा खरे पेमेंट नाही',
    navOverview: 'डॅशबोर्ड',
    navScan: 'स्कॅन आणि टेस्ट लॅब',
    navApprovals: 'मंजुरी रांग',
    navMiniPo: 'मिनी-पीओ हब',
    navProof: 'पुरावा व ऑडिट',
    navLanding: 'मुख्य पृष्ठ',
    roleOwner: 'मालक मोड',
    roleStaff: 'कर्मचारी (लॉक)',
    privacyOn: 'गोपनीयता ब्लर चालू',
    privacyOff: 'गोपनीयता ब्लर बंद',
    reveal10s: 'दाखवा (10s)',
    hideNow: 'आत्ता लपवा',
    lockScreen: 'स्क्रीन लॉक',
    lightMode: 'लाइट',
    darkMode: 'डार्क',
    uiLanguage: 'भाषा',
    kpiProtected: 'संरक्षित रक्कम',
    kpiHeld: 'तपासणीसाठी थांबवले',
    kpiPaid: 'ऑटो-पेड / दिले',
    kpiBudget: 'साप्ताहिक बजेट',
    recentInvoices: 'अलीकडील बिले',
    statusClear: 'सत्यापित',
    statusFlagged: 'तपासणीसाठी थांबवले',
    statusPaid: 'पेमेंट पूर्ण',
    statusApproved: 'मंजूर',
    statusRejected: 'नाकारले',
    statusPaying: 'पेमेंट सुरू',
    statusFailed: 'अयशस्वी',
    statusReceived: 'प्राप्त',
    statusExtracted: 'एक्सट्रॅक्टेड',
    scanUploadTitle: 'पुरवठादार बिल अपलोड करा (PDF, PNG, JPG, TXT)',
    approveAndPay: 'मंजूर करा व पैसे पाठवा',
    reject: 'बिल नाकारा',
    ownerOnlyBanner: 'फक्त मालकासाठी — Server RBAC HTTP 403',
    saveMiniPo: 'ओपन मिनी-पीओ जतन करा',
    runBenchmark: '१८-बिल EN/HI/MR बेंचमार्क चालवा',
    verifyIntegrity: 'चेन तपासा',
    exportCsv: 'CSV डाउनलोड',
    resetDemo: 'डेमो रीसेट करा',
  },
};
