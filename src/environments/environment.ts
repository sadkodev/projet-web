import type { FirebaseProjectConfig } from '../app/core/config/firebase.config';

export const environment = {
  production: false,
  firebase: {
    apiKey: "AIzaSyD8LCgabZ8sn-SeTSYShPMV_NTU_ECs5eU",
  authDomain: "dev-quebec.firebaseapp.com",
  projectId: "dev-quebec",
  storageBucket: "dev-quebec.firebasestorage.app",
  messagingSenderId: "327818176629",
  appId: "1:327818176629:web:7844a925db9c09c7f2b03c",
  measurementId: "G-J2DRXXPW7J"
  } satisfies FirebaseProjectConfig,
};
