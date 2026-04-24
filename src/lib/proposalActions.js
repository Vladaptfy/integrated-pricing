import { base44 } from "@/api/base44Client";

async function findMatchingActivePriceRecords(proposal) {
  if (proposal.customer_id && proposal.product_id) {
    const byId = await base44.entities.PriceRecord.filter({
      customer_id: proposal.customer_id,
      product_id: proposal.product_id,
      status: "Active",
    });
    if (byId.length > 0) return byId;
  }
  if (proposal.customer_name && proposal.product_name) {
    return base44.entities.PriceRecord.filter({
      customer_name: proposal.customer_name,
      product_name: proposal.product_name,
      status: "Active",
    });
  }
  return [];
}

function recomputeDerivedFields(record, proposedPrice, proposedDiscountPct) {
  const listPrice = record.list_price ?? proposedPrice;
  const discountPct = proposedDiscountPct != null && proposedDiscountPct !== ""
    ? Number(proposedDiscountPct)
    : listPrice > 0
      ? ((listPrice - proposedPrice) / listPrice) * 100
      : 0;
  const totalCost = record.total_cost ?? 0;
  const marginCad = proposedPrice - totalCost;
  const marginPct = proposedPrice > 0 ? (marginCad / proposedPrice) * 100 : 0;
  return {
    net_price: proposedPrice,
    discount_pct: Number(discountPct.toFixed(2)),
    margin_cad: Number(marginCad.toFixed(2)),
    margin_pct: Number(marginPct.toFixed(2)),
    valid_from: new Date().toISOString().split("T")[0],
  };
}

export async function applyProposalToPriceList(proposal) {
  if (proposal.proposed_price == null || proposal.proposed_price === "") return;
  const proposedPrice = Number(proposal.proposed_price);
  const records = await findMatchingActivePriceRecords(proposal);

  if (records.length > 0) {
    for (const record of records) {
      await base44.entities.PriceRecord.update(
        record.id,
        recomputeDerivedFields(record, proposedPrice, proposal.proposed_discount_pct),
      );
    }
    return;
  }

  const listPrice = proposedPrice;
  const totalCost = Number(proposal.base_cost || 0) + Number(proposal.freight_cost || 0) + Number(proposal.surcharges || 0);
  const marginCad = proposedPrice - totalCost;
  await base44.entities.PriceRecord.create({
    customer_id: proposal.customer_id || "",
    customer_name: proposal.customer_name || "",
    customer_segment: proposal.customer_segment || "",
    product_id: proposal.product_id || "",
    product_name: proposal.product_name || "",
    product_family: proposal.product_family || "",
    region: proposal.region || "",
    currency: "CAD",
    list_price: listPrice,
    net_price: proposedPrice,
    discount_pct: Number(proposal.proposed_discount_pct || 0),
    base_cost: Number(proposal.base_cost || 0),
    freight_cost: Number(proposal.freight_cost || 0),
    other_surcharges: Number(proposal.surcharges || 0),
    total_cost: totalCost,
    margin_cad: Number(marginCad.toFixed(2)),
    margin_pct: proposedPrice > 0 ? Number(((marginCad / proposedPrice) * 100).toFixed(2)) : 0,
    floor_price: Number(proposal.floor_price || 0),
    valid_from: proposal.valid_from || new Date().toISOString().split("T")[0],
    valid_to: proposal.valid_to || "",
    is_tender: proposal.is_tender || false,
    contract_reference: "",
    status: "Active",
    version: 1,
  });
}
