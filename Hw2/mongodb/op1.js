//stessa query eseguita in hw1
printjson(db.releases
  .find(
    { country_code: "IT", "date_parts.year": 1995 },
    { title: 1, country_code: 1, "date_parts.year": 1, source: 1 }
  )
  .sort({ title: 1, _id: 1 })
  .limit(10).toArray());

