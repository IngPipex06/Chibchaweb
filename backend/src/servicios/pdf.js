/** Junta en un Buffer el documento PDF que devuelven los `exportarPDF` del dominio. */
export function leerPDF(documento) {
	return new Promise((resolver, rechazar) => {
		const partes = [];
		documento.on('data', (parte) => partes.push(parte));
		documento.on('end', () => resolver(Buffer.concat(partes)));
		documento.on('error', rechazar);
	});
}
