//Cercare le prime dieci edizioni italiane del 1995 (OP1)

//Filtra per paese e anno, ordina per title e _id
// tramite limit, il risultato è limitato a 10 documenti

db.releases
  .find(
    { country_code: "IT", "date_parts.year": 1995 },
    { title: 1, country_code: 1, "date_parts.year": 1, source: 1 }
  )
  .sort({ title: 1, _id: 1 })
  .limit(10)
