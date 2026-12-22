import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    bom_json: {
                        table: 'sys_module'
                        id: '71c7efdbf0264a67adab9d52e3906d7e'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: '2151dfbd3e484e669f2194fdcc84981c'
                    }
                }
            }
        }
    }
}
