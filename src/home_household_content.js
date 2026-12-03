// Original Arlmere household terms. Canon/era packs supply their own terms.
export const TUTOR='home.manor.tutor',SUPPLIER='home.manor.supplier';
export const HOUSEHOLD_TERMS={id:'arlmere.household',source:'original',energy:60,lessonMinutes:20,lessonXP:12,lessonCap:120};
export const HOUSEHOLD_PEOPLE=[{id:TUTOR,name:'Sera',role:'Reading tutor'},{id:SUPPLIER,name:'Mara',role:'Village provisioner'}];
// Arlmere's rutted path and the three-day contract are original setting values.
export const WASHHOUSE = Object.freeze({
    day:1440, days:3, fee:8, coverMinutes:30, washMinutes:8, washStamina:8,
    startingIntegrity:60, safeIntegrity:40, dailyChange:12, meat:4, logs:2,
    keep:'home.washhouse.keep', deliver:'home.washhouse.deliver',
    cover:'home.washhouse.cover', wash:'home.washhouse.wash',
});
