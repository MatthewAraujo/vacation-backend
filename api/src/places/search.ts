// Keep the original spelling for display. Match Latin diacritics without
// installing an extra PostgreSQL extension or stripping other writing systems.
const accented = "áàâãäåçéèêëíìîïñóòôõöúùûüýÿ";
const plain = accented.normalize("NFD").replace(/\p{M}/gu, "");
const replacements = new Map(
	[...accented].map((letter, i) => [letter, plain[i]]),
);

export function searchKey(text: string) {
	return [...text.normalize("NFC").trim().toLowerCase()]
		.map((c) => replacements.get(c) ?? c)
		.join("")
		.replace(/\s+/gu, " ");
}

export function publicSearch(text: string) {
	const key = searchKey(text);
	const tokens = [...new Set(key.split(" "))];
	return {
		args: [key, accented, plain, tokens],
		sql: `WITH candidates AS (
 SELECT id,name,context,kind,point FROM vacation.region
 UNION ALL SELECT id,name,context,'place',point FROM vacation.place WHERE visible
), searchable AS (
 SELECT *,translate(lower(normalize(name,NFC)),$2,$3) AS title,
 translate(lower(normalize(context,NFC)),$2,$3) AS area FROM candidates
)
SELECT id,name,context,kind,ST_X(point) longitude,ST_Y(point) latitude
FROM searchable
WHERE NOT EXISTS (
 SELECT 1 FROM unnest($4::text[]) AS terms(word)
 WHERE strpos(title,word)=0 AND strpos(area,word)=0
)
ORDER BY (title=$1) DESC,(strpos(title,$1)=1) DESC,(strpos(title,$1)>0) DESC,
 name,context,kind,id LIMIT 30`,
	};
}
