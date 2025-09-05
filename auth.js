// auth.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

console.log("[auth] cargando app…");
const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
console.log("[auth] projectId:", app.options.projectId);

// Redirigir siempre que haya sesión
onAuthStateChanged(auth, (user) => {
  console.log("[auth] onAuthStateChanged:", !!user, user?.uid);
  if (user) {
    location.href = "inventario.html";
  }
});

// Intentar login anónimo al cargar
signInAnonymously(auth)
  .then(cred => {
    console.log("[auth] signInAnonymously OK uid:", cred.user.uid);
    // por si onAuthStateChanged se demora, navegamos igual:
    location.href = "inventario.html";
  })
  .catch(err => {
    console.error("[auth] error:", err.code, err.message);
    alert(
      "No se pudo iniciar sesión.\n" +
      "• Habilita 'Anónimo' en Firebase → Authentication → Métodos de acceso.\n" +
      "• Agrega tu dominio en Authentication → Dominios autorizados.\n" +
      "• Abre con http://localhost (no file://)."
    );
  });

// Por si el usuario igual hace clic
document.getElementById("btnLogin")?.addEventListener("click", async () => {
  try {
    const cred = await signInAnonymously(auth);
    console.log("[auth] click → uid:", cred.user.uid);
    location.href = "inventario.html";
  } catch (e) {
    console.error("[auth] click error:", e.code);
    alert("Habilita inicio anónimo en Firebase.");
  }
});
