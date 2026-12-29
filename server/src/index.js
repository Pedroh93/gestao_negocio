import { initDb } from "./db.js";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT || 3001);

initDb()
  .then(() => {
    const app = createApp();
    app.listen(PORT, () => console.log(`API rodando na porta ${PORT}`));
  })
  .catch((err) => {
    console.error("Falha ao iniciar banco de dados:", err);
    process.exit(1);
  });
