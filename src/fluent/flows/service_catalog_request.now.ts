import '@servicenow/sdk/global'
import { Flow, wfa, action, trigger } from '@servicenow/sdk/automation'

export const serviceCatalogRequestFlow = Flow(
    {
        $id: Now.ID['service_catalog_request_flow'],
        name: 'Service Catalog Request',
        runAs: 'system',
    },
    wfa.trigger(
        trigger.record.createdOrUpdated,
        { $id: Now.ID['service_catalog_request_trigger'] },
        { table: 'sc_request', condition: '', run_flow_in: 'background' }
    ),
    (params) => {
        // Legacy activity: "Set Requested"
        wfa.action(action.core.updateRecord, { $id: Now.ID['service_catalog_request_set_requested'] }, {
            table_name: 'sc_request',
            record: wfa.dataPill(params.trigger.current, 'reference'),
            values: TemplateValue({ approval: 'requested' }),
        })

        // Legacy activity: "Price <= $1,000?"
        wfa.flowLogic.if(
            {
                $id: Now.ID['service_catalog_request_if_price_lte_1000'],
                condition: `${wfa.dataPill(params.trigger.current.price, 'string')}<=1000`,
            },
            () => {
                // Legacy activity: "Automatic approval"
                wfa.action(action.core.updateRecord, { $id: Now.ID['service_catalog_request_set_auto_approval_comment'] }, {
                    table_name: 'sc_request',
                    record: wfa.dataPill(params.trigger.current, 'reference'),
                    values: TemplateValue({ comments: 'Request automatically approved for total price <= $1000' }),
                })

                // Legacy activity: "Approved"
                wfa.action(action.core.updateRecord, { $id: Now.ID['service_catalog_request_mark_auto_approved'] }, {
                    table_name: 'sc_request',
                    record: wfa.dataPill(params.trigger.current, 'reference'),
                    values: TemplateValue({ approval: 'approved' }),
                })
            }
        )
        wfa.flowLogic.else({ $id: Now.ID['service_catalog_request_else_group_approval'] }, () => {
            // Legacy activity: "Catalog Request Approvers"
            // MANUAL REVIEW: The legacy approval references schedule 08fcd0830a0a0b2600079f56b1adb9ae and relative duration 3bf802c20a0a0b52008e2859cd8abcf2, but the mapping package does not provide enough decoded detail to reproduce the exact Fluent due-date behavior confidently.
            const approval = wfa.action(
                action.core.askForApproval,
                { $id: Now.ID['service_catalog_request_catalog_request_approvers'] },
                {
                    record: wfa.dataPill(params.trigger.current, 'reference'),
                    table: 'sc_request',
                    approval_reason: 'Catalog Request Approvers > $1000 approval required',
                    approval_conditions: wfa.approvalRules({
                        conditionType: 'OR',
                        ruleSets: [
                            {
                                action: 'ApprovesRejects',
                                conditionType: 'AND',
                                rules: [
                                    [
                                        {
                                            ruleType: 'Any',
                                            users: [],
                                            groups: ['220f8e71c61122840197e57c33464f70'],
                                            manual: false,
                                        },
                                    ],
                                ],
                            },
                        ],
                    }),
                    due_date: wfa.approvalDueDate({
                        action: 'reject', dateType: 'actual', date: '{}',
                        duration: 0, durationType: 'seconds', daysSchedule: '',
                    }),
                }
            )

            // Legacy activity: "Catalog Request Approvers" result routing
            wfa.flowLogic.if(
                {
                    $id: Now.ID['service_catalog_request_if_group_approved_or_skipped'],
                    condition: `${wfa.dataPill(approval.approval_state, 'choice')}INapproved,skipped`,
                },
                () => {
                    // Legacy activity: "Approved"
                    wfa.action(action.core.updateRecord, { $id: Now.ID['service_catalog_request_mark_group_approved'] }, {
                        table_name: 'sc_request',
                        record: wfa.dataPill(params.trigger.current, 'reference'),
                        values: TemplateValue({ approval: 'approved' }),
                    })
                }
            )
            wfa.flowLogic.elseIf(
                {
                    $id: Now.ID['service_catalog_request_else_if_group_rejected'],
                    condition: `${wfa.dataPill(approval.approval_state, 'choice')}=rejected`,
                },
                () => {
                    // Legacy activity: "Rejected"
                    wfa.action(action.core.updateRecord, { $id: Now.ID['service_catalog_request_mark_group_rejected'] }, {
                        table_name: 'sc_request',
                        record: wfa.dataPill(params.trigger.current, 'reference'),
                        values: TemplateValue({ approval: 'rejected' }),
                    })
                }
            )
        })
    }
)
