import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// إعدادات مشروع Firebase (عامة بطبيعتها، والحماية تأتي من قواعد Firestore وقائمة النطاقات المصرّح بها)
export const firebaseConfig = {
  apiKey: 'AIzaSyCMtNQTSJp9S7KKBu11I_IvajAYvnwg1Ew',
  authDomain: 'flutter-udemy-49a05.firebaseapp.com',
  projectId: 'flutter-udemy-49a05',
  storageBucket: 'flutter-udemy-49a05.appspot.com',
  messagingSenderId: '866414384189',
  appId: '1:866414384189:web:b9884471b35c8db9320654',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
