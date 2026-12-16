import { test } from 'vitest';
import assert from 'node:assert/strict';
import { parseTransaction, categoryForType } from '../src/lib/parser';

test('التصنيف يبقى إن ناسب النوع الجديد، وإلا يصبح «أخرى»', () => {
  assert.equal(categoryForType('expense', 'طعام ومطاعم'), 'طعام ومطاعم');
  assert.equal(categoryForType('income', 'طعام ومطاعم'), 'أخرى');
  assert.equal(categoryForType('income', 'راتب'), 'راتب');
  assert.equal(categoryForType('savings', 'ذهب'), 'ذهب');
});

test('مصروف بأرقام مكتوبة بالحروف وتصنيف الغرض', () => {
  const r = parseTransaction('صرفت خمسة وعشرين ليرة على الغداء');
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 25);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.category, 'طعام ومطاعم');
  assert.equal(r.note, 'الغداء');
});

test('أرقام هندية وكلمة بقالة', () => {
  const r = parseTransaction('٢٥ ليرة بقالة');
  assert.equal(r.amount, 25);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.category, 'طعام ومطاعم');
  assert.equal(r.type, 'expense');
});

test('مئة وخمسين مع فاتورة الكهرباء', () => {
  const r = parseTransaction('دفعت مئة وخمسين ليرة فاتورة الكهرباء');
  assert.equal(r.amount, 150);
  assert.equal(r.category, 'فواتير وخدمات');
  assert.equal(r.note, 'فاتورة الكهرباء');
});

test('دخل: ثلاثة آلاف دولار راتب', () => {
  const r = parseTransaction('استلمت ثلاثة آلاف دولار راتب');
  assert.equal(r.type, 'income');
  assert.equal(r.amount, 3000);
  assert.equal(r.currency, 'دولار');
  assert.equal(r.category, 'راتب');
});

test('شراء ذهب بخمسمية دولار', () => {
  const r = parseTransaction('شريت ذهب بخمسمية دولار');
  assert.equal(r.type, 'savings');
  assert.equal(r.amount, 500);
  assert.equal(r.currency, 'دولار');
  assert.equal(r.toCurrency, 'ذهب');
  assert.equal(r.toAmount, null);
  assert.equal(r.category, 'ذهب');
});

test('تصريف: حولت ألف ليرة إلى ثلاثمية دولار', () => {
  const r = parseTransaction('حولت ألف ليرة إلى ثلاثمية دولار');
  assert.equal(r.type, 'exchange');
  assert.equal(r.amount, 1000);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.toAmount, 300);
  assert.equal(r.toCurrency, 'دولار');
  assert.equal(r.category, 'تصريف عملة');
});

test('شراء دولار بالليرة تصريف، والمبلغ المدفوع هو الأخير والمستلم هو الأول', () => {
  const r = parseTransaction('اشتريت 1000 دولار بـ 3750 ليرة');
  assert.equal(r.type, 'exchange');
  assert.equal(r.amount, 3750);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.toAmount, 1000);
  assert.equal(r.toCurrency, 'دولار');
});

test('ادخار بالحروف: خمسة عشر ليرة', () => {
  const r = parseTransaction('ادخرت خمسة عشر ليرة');
  assert.equal(r.type, 'savings');
  assert.equal(r.amount, 15);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.category, 'ادخار عام');
});

test('مية ليرة تاكسي', () => {
  const r = parseTransaction('مية ليرة تاكسي');
  assert.equal(r.amount, 100);
  assert.equal(r.category, 'مواصلات');
});

test('رقم بفاصلة الآلاف', () => {
  const r = parseTransaction('1,500 ليرة إيجار');
  assert.equal(r.amount, 1500);
  assert.equal(r.category, 'إيجار وسكن');
});

test('اثنين وعشرين', () => {
  assert.equal(parseTransaction('اثنين وعشرين دولار').amount, 22);
});

test('ألفين وخمسمية', () => {
  assert.equal(parseTransaction('ألفين وخمسمية').amount, 2500);
});

test('ألف و خمسمية', () => {
  assert.equal(parseTransaction('ألف و خمسمية').amount, 1500);
});

test('بالليرة والمحطة: الغرض يبقى كما قيل', () => {
  const r = parseTransaction('صرفت 50 ليرة على البنزين بالمحطة');
  assert.equal(r.amount, 50);
  assert.equal(r.category, 'مواصلات');
  assert.equal(r.note, 'البنزين بالمحطة');
});

test('جملة بدون مبلغ لا تنتج مبلغاً', () => {
  const r = parseTransaction('اشتريت كتاب');
  assert.equal(r.amount, null);
  assert.equal(r.type, 'expense');
  assert.equal(r.category, 'تعليم');
});

test('نص فارغ', () => {
  const r = parseTransaction('');
  assert.equal(r.amount, null);
  assert.equal(r.type, 'expense');
  assert.equal(r.category, 'أخرى');
});

// ---------- اللهجة السورية ----------

test('سوري: تلتمية ليرة سورية كهربا', () => {
  const r = parseTransaction('دفعت تلتمية ليرة سورية كهربا');
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 300);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.category, 'فواتير وخدمات');
  assert.equal(r.note, 'كهربا');
});

test('سوري: حداشر ليرة قهوة', () => {
  const r = parseTransaction('صرفت حداشر ليرة قهوة');
  assert.equal(r.amount, 11);
  assert.equal(r.category, 'طعام ومطاعم');
});

test('سوري: خمستاشر دولار ومية', () => {
  const r = parseTransaction('دفعت خمستاشر دولار اجار');
  assert.equal(r.amount, 15);
  assert.equal(r.currency, 'دولار');
  assert.equal(r.category, 'إيجار وسكن');
});

test('سوري: ميت ألف ليرة راتب', () => {
  const r = parseTransaction('قبضت ميت ألف ليرة راتب');
  assert.equal(r.type, 'income');
  assert.equal(r.amount, 100000);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.category, 'راتب');
});

test('سوري: سرفيس بالليرة', () => {
  const r = parseTransaction('دفعت 500 ليرة سرفيس');
  assert.equal(r.amount, 500);
  assert.equal(r.category, 'مواصلات');
});

test('سوري: بدلت مية دولار بتلتمية ليرة', () => {
  const r = parseTransaction('بدلت مية دولار بتلتمية ليرة');
  assert.equal(r.type, 'exchange');
  assert.equal(r.amount, 100);
  assert.equal(r.currency, 'دولار');
  assert.equal(r.toAmount, 300);
  assert.equal(r.toCurrency, 'ليرة سورية');
});

test('سوري: حطيت خمسمية ليرة للتوفير', () => {
  const r = parseTransaction('حطيت خمسمية ليرة للتوفير');
  assert.equal(r.type, 'savings');
  assert.equal(r.amount, 500);
  assert.equal(r.currency, 'ليرة سورية');
});

test('العملة الافتراضية لا تُدرج في الغرض', () => {
  const r = parseTransaction('صرفت 40 ليرة سورية على الخبز');
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.note, 'الخبز');
  assert.equal(r.category, 'طعام ومطاعم');
});

test('سوري: اشتريت 100 دولار بـ 13000 ليرة', () => {
  const r = parseTransaction('اشتريت 100 دولار بـ 13000 ليرة');
  assert.equal(r.type, 'exchange');
  assert.equal(r.amount, 13000);
  assert.equal(r.currency, 'ليرة سورية');
  assert.equal(r.toAmount, 100);
  assert.equal(r.toCurrency, 'دولار');
});


