trigger OpportunityKickoff on Opportunity (after update) {
    OpportunityKickoffHandler.afterUpdate(Trigger.new, Trigger.oldMap);
}
