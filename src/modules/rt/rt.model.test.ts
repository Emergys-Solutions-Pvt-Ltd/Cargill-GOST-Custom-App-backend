import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./rt.model.js");

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const TICKET_ID = "a0B5g00000ZebrA42Q";

describe("getRtTicketDetailsModel", () => {
  it("returns the ticket row, matched on col_id with a bound param", async () => {
    const row = { ticketId: TICKET_ID, ticketNumber: "RT-1" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getRtTicketDetailsModel(TICKET_ID)).resolves.toEqual(row);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_rt WHERE col_id = $1");
    expect(String(sql)).not.toContain(TICKET_ID);
    expect(params).toEqual([TICKET_ID]);
  });

  it("maps every column of the RT Detail Page mapping, with the kilograms as text", async () => {
    query.mockResolvedValue(queryResult([{ ticketId: TICKET_ID }]));

    await model.getRtTicketDetailsModel(TICKET_ID);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain('col_id AS "ticketId"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_bmcrf_acopio__c AS "collection"');
    expect(sql).toContain('col_bmcrf_cliente_emisor_name__c AS "issuerClient"');
    expect(sql).toContain('col_bmcrf_cliente_receptor_name__c AS "receiverClient"');
    expect(sql).toContain('col_bmcrf_condicion_para_recibir__c AS "conditionForReceivingGoods"');
    expect(sql).toContain('col_bmcrf_intervino_corredor__c AS "brokerInvolved"');
    expect(sql).toContain('col_bmcrf_corredor__c AS "broker"');
    expect(sql).toContain('col_bmcrf_contrato_de_servicio__c AS "serviceContract"');
    expect(sql).toContain('col_bmcrf_producto__c AS "product"');
    expect(sql).toContain('col_bmcrf_cosecha__c AS "harvest"');
    expect(sql).toContain('col_bmcrf_gastos_de_flete__c AS "freightCharges"');
    expect(sql).toContain('col_bmcrf_descuento_comercial__c AS "commercialDiscount"');
    expect(sql).toContain(
      'col_bmcrf_traslada_servicios_al_receptor__c AS "transferServicesToReceiver"',
    );
    expect(sql).toContain(
      'col_bmcrf_kilos_totals_a_transferir__c::text AS "totalKilogramsToTransfer"',
    );
    expect(sql).toContain('col_createddate AS "creationDate"');
    expect(sql).toContain('col_bmcrf_bu_name__c AS "buName"');
    expect(sql).toContain('col_bmcrf_bu_observation__c AS "buObservation"');
    expect(sql).toContain('col_ownerid AS "assignedEquipment"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).toContain('col_bmcrf_certification_observation__c AS "certificationObservation"');
    expect(sql).toContain('col_bmcrf_rt__c AS "rt"');
    expect(sql).toContain('col_bmcrf_j7_d__c AS "j7D"');
    expect(sql).toContain('col_bmcrf_nc__c AS "nc"');
    expect(sql).toContain('col_bmcrf_ri__c AS "ri"');
    expect(sql).toContain('col_bmcrf_estado__c AS "status"');
    expect(sql).toContain('col_bmcrf_control_observation__c AS "controlObservation"');
    expect(sql.match(/ AS "/g)).toHaveLength(27);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getRtTicketDetailsModel("missing")).resolves.toEqual({ error: "NOT_FOUND" });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtTicketDetailsModel(TICKET_ID)).rejects.toThrow("db down");
  });
});

describe("getRtAttachmentsModel", () => {
  it("returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }, { attachmentId: "A2" }]));

    await expect(model.getRtAttachmentsModel(TICKET_ID)).resolves.toEqual([
      { attachmentId: "A1" },
      { attachmentId: "A2" },
    ]);

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain("FROM gost.tbl_gost_attachment WHERE col_parentid = $1");
    expect(s).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(s).toContain('col_bodylength::double precision AS "size"');
    expect(s).toContain('col_s3relativepath AS "relativePath"');
    expect(String(sql)).not.toContain(TICKET_ID);
    expect(params).toEqual([TICKET_ID]);
  });

  it("returns an empty list when the ticket has no attachments", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getRtAttachmentsModel(TICKET_ID)).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtAttachmentsModel(TICKET_ID)).rejects.toThrow("db down");
  });
});
