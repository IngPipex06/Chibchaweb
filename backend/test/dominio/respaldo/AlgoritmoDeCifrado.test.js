import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AlgoritmoDeCifradoAES256 } from '../../../src/dominio/respaldo/AlgoritmoDeCifradoAES256.js';
import { AlgoritmoDeCifrado } from '../../../src/dominio/respaldo/AlgoritmoDeCifrado.js';
import { AlgoritmoDeCifradoARIA256 } from '../../../src/dominio/respaldo/AlgoritmoDeCifradoARIA256.js';
import { AlgoritmoDeCifradoCamellia256 } from '../../../src/dominio/respaldo/AlgoritmoDeCifradoCamellia256.js';
import { AlgoritmoDeCifradoChaCha20 } from '../../../src/dominio/respaldo/AlgoritmoDeCifradoChaCha20.js';

const ALGORITMOS = [
	AlgoritmoDeCifradoAES256,
	AlgoritmoDeCifradoChaCha20,
	AlgoritmoDeCifradoARIA256,
	AlgoritmoDeCifradoCamellia256,
];
const TEXTO = 'Respaldo de pago: comprobante Nº 42, señor Ñandú. '.repeat(200);

for (const Algoritmo of ALGORITMOS) {
	test(`${Algoritmo.name} recupera el texto original`, () => {
		const algoritmo = new Algoritmo();
		const cifrado = algoritmo.cifrar(TEXTO);
		assert.equal(algoritmo.descifrar(cifrado), TEXTO);
		assert.equal(Buffer.from(cifrado, 'base64').includes('Respaldo'), false);
		assert.equal(algoritmo.descifrar(algoritmo.cifrar('')), '');
	});

	test(`${Algoritmo.name} no repite el resultado para el mismo texto`, () => {
		const algoritmo = new Algoritmo();
		assert.notEqual(algoritmo.cifrar(TEXTO), algoritmo.cifrar(TEXTO));
	});
}

for (const Algoritmo of [AlgoritmoDeCifradoAES256, AlgoritmoDeCifradoARIA256, AlgoritmoDeCifradoChaCha20]) {
	test(`${Algoritmo.name} rechaza un contenido alterado`, () => {
		const algoritmo = new Algoritmo();
		const paquete = Buffer.from(algoritmo.cifrar(TEXTO), 'base64');
		paquete[paquete.length - 1] ^= 1;
		assert.throws(() => algoritmo.descifrar(paquete.toString('base64')));
	});
}

test('AlgoritmoDeCifrado es una interfaz y no se instancia', () => {
	assert.throws(() => new AlgoritmoDeCifrado());
});
