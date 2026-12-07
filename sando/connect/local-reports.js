(function () {
  const areas = new Set(["San Fernando", "Cocoyea", "Mon Repos", "Pleasantville", "Marabella", "Vistabella"]);
  const list = window.FTNDemoEngine.generate({ scenario: "normal", count: 140, seed: "sando-local-review" }).reports;
  window.SandoReviewReports = list.filter(report => areas.has(report.community)).slice(0, 48).map((report, index) => {
    const id = "SC-" + String(index + 1).padStart(4, "0");
    const photos = report.photos.filter(photo => photo.startsWith("assets/") || photo.startsWith("./assets/"));
    return { ...report, id, caseNumber: id,
      description: report.description.split(" This is Sando Connect demonstration data,")[0],
      photos, photo_data_url: photos[0] || "", evidenceCount: photos.length,
      metadata: { seeded: true } };
  });
})();
