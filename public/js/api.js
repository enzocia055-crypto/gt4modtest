// Cliente da API local (mesmas acoes do site original: listar, publicar,
// editar, remover, avaliar, baixar, criar/conta e enviar arquivo em pedacos)

async function post(path, body) {
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
  } catch (e) {
    throw new Error('sem_conexao');
  }
  let data = null;
  try {
    data = await res.json();
  } catch (e) {}
  if (!res.ok) {
    const err = new Error((data && (data.message || data.error)) || `HTTP ${res.status}`);
    err.code = data && data.error;
    err.status = res.status;
    err.isApi = true;
    throw err;
  }
  return data;
}

export const api = {
  listMods: ({ actorId, accountToken }) => post('/api/list-mods', { actorId, accountToken }),
  rateMod: ({ id, stars, actorId, accountToken }) => post('/api/rate', { id, stars, actorId, accountToken }),
  deleteMod: ({ id, actorId, accountToken }) => post('/api/delete-mod', { id, actorId, accountToken }),
  uploadChunk: ({ uploadId, index, dataBase64, accountToken }) =>
    post('/api/upload-chunk', { uploadId, index, dataBase64, accountToken }),
  publishMod: (payload) => post('/api/publish-mod', payload),
  updateMod: (payload) => post('/api/update-mod', payload),
  trackDownload: ({ id }) => post('/api/track-download', { id }),
  createAccount: (payload) => post('/api/create-account', payload),
  getAccount: ({ accountToken, actorId }) => post('/api/get-account', { accountToken, actorId }),
  updateAccount: (payload) => post('/api/update-account', payload),
};
