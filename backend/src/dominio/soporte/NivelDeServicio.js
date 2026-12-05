export class NivelDeServicio {
	static Nivel1 = new NivelDeServicio();
	static Nivel2 = new NivelDeServicio();
	static Nivel3 = new NivelDeServicio();

	/**
	 * @returns {NivelDeServicio}
	 */
	siguiente() {
		if (this === NivelDeServicio.Nivel1) return NivelDeServicio.Nivel2;
		return NivelDeServicio.Nivel3;
	}
}

Object.freeze(NivelDeServicio);
