import { promises as dns, setServers } from "node:dns";
import { MongoClient, type Db } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  _mongoClientPromiseDirect?: Promise<MongoClient>;
};

function configureDns() {
  // O resolvedor padrão do Node neste Windows recusa consulta SRV (mongodb+srv).
  setServers(["1.1.1.1", "8.8.8.8"]);
}

async function toDirectUri(uri: string) {
  if (!uri.startsWith("mongodb+srv://")) return uri;

  configureDns();
  const url = new URL(uri);
  const [srv, txt] = await Promise.all([
    dns.resolveSrv(`_mongodb._tcp.${url.hostname}`),
    dns.resolveTxt(url.hostname).catch(() => [] as string[][]),
  ]);

  if (srv.length === 0) {
    throw new Error("Nenhum host encontrado para o cluster.");
  }

  const hosts = srv.map((record) => `${record.name.replace(/\.$/, "")}:${record.port}`).join(",");
  const database = url.pathname.replace(/^\//, "") || "sistema-escala";
  const options = new URLSearchParams(txt.flat().join("&"));
  options.set("tls", "true");
  const user = encodeURIComponent(decodeURIComponent(url.username));
  const password = encodeURIComponent(decodeURIComponent(url.password));

  return `mongodb://${user}:${password}@${hosts}/${database}?${options.toString()}`;
}

function getClientPromise() {
  const uri = process.env.MONGO_URL;

  if (!uri) {
    throw new Error("MONGO_URL não está definida.");
  }

  if (!globalForMongo._mongoClientPromiseDirect) {
    globalForMongo._mongoClientPromiseDirect = toDirectUri(uri)
      .then((directUri) =>
        new MongoClient(directUri, { serverSelectionTimeoutMS: 8000, family: 4 }).connect(),
      )
      .catch((error: unknown) => {
        globalForMongo._mongoClientPromiseDirect = undefined;
        throw error;
      });
  }

  return globalForMongo._mongoClientPromiseDirect;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  return client.db("sistema-escala");
}
