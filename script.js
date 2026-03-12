const app = {
    patients: JSON.parse(localStorage.getItem('reha_patients')) || [],
    currentUserId: null,
    currentOrderId: null,
    PASSWORD: "0601",

    init() {
        this.renderGoalTable();
        this.showMenu();
    },

    // 画面遷移管理
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
        document.getElementById(screenId).classList.remove('hidden');
        window.scrollTo(0, 0);
    },

    showMenu() { this.showScreen('menu-screen'); },

    // 検索アクセス制限
    requestListAccess() {
        document.getElementById('password-modal').classList.remove('hidden');
        const input = document.getElementById('list-pass');
        input.value = '';
        input.focus();
    },

    closeModal() { document.getElementById('password-modal').classList.add('hidden'); },

    checkListPassword() {
        const pass = document.getElementById('list-pass').value;
        if (pass === this.PASSWORD) {
            this.closeModal();
            this.showList();
        } else {
            alert('パスワードが正しくありません');
        }
    },

    // 利用者一覧
    showList() {
        this.showScreen('list-screen');
        this.renderList();
    },

    renderList() {
        const query = document.getElementById('search-input').value.toLowerCase();
        const container = document.getElementById('user-list-container');
        container.innerHTML = '';
        this.patients.filter(p => p.name.includes(query)).forEach(p => {
            const div = document.createElement('div');
            div.className = 'card';
            div.innerHTML = `
                <div><strong>${p.name}</strong> (${p.careLevel})</div>
                <button onclick="app.showChart('${p.id}')">カルテを開く</button>
            `;
            container.appendChild(div);
        });
    },

    // 履歴（カルテ）画面
    showChart(userId) {
        this.currentUserId = userId;
        const patient = this.patients.find(p => p.id === userId);
        this.showScreen('chart-screen');
        document.getElementById('chart-user-name').innerText = `${patient.name} 様`;
        document.getElementById('user-info-summary').innerHTML = `
            <div style="font-size:1.1em;">
                <b>介護度:</b> ${patient.careLevel} <br>
                <b>担当ケアマネ:</b> ${patient.careManager || '未設定'}
            </div>
        `;
        
        const historyContainer = document.getElementById('history-container');
        historyContainer.innerHTML = '';
        patient.orders.slice().reverse().forEach(order => {
            const div = document.createElement('div');
            div.className = 'card';
            div.innerHTML = `
                <div>作成日: ${order.date}</div>
                <button onclick="app.editOrder('${patient.id}', '${order.id}')">表示・編集</button>
            `;
            historyContainer.appendChild(div);
        });
    },

    // オーダー入力フォーム
    showOrderForm(isNew = true) {
        if (isNew) { 
            this.currentUserId = (this.currentUserId) ? this.currentUserId : null; 
            this.currentOrderId = null; 
        }
        this.showScreen('order-screen');
        const form = document.getElementById('order-form');
        form.reset();
        this.renderGoalTable();
        document.getElementById('delete-btn').classList.toggle('hidden', isNew);
        
        if (this.currentUserId) {
            const p = this.patients.find(x => x.id === this.currentUserId);
            form.userName.value = p.name;
            form.careLevel.value = p.careLevel;
            form.careManager.value = p.careManager;
        }
    },

    editOrder(userId, orderId) {
        this.currentUserId = userId;
        this.currentOrderId = orderId;
        this.showOrderForm(false);
        const patient = this.patients.find(p => p.id === userId);
        const order = patient.orders.find(o => o.id === orderId);
        const form = document.getElementById('order-form');
        
        form.userName.value = patient.name;
        form.careLevel.value = patient.careLevel;
        form.careManager.value = patient.careManager;
        
        order.diseases.forEach(d => { const cb = form.querySelector(`input[value="${d}"]`); if(cb) cb.checked = true; });
        order.symptoms.forEach(s => { const cb = form.querySelector(`input[value="${s}"]`); if(cb) cb.checked = true; });
        form.restriction.value = order.restriction;
        form.restrictionDetail.value = order.restrictionDetail;
        form.infoSharing.value = order.infoSharing;
        form.staffComment.value = order.staffComment;
        
        order.goals.forEach((g, i) => {
            const row = document.querySelectorAll('#goal-table-body tr')[i];
            row.querySelector('input[type="checkbox"]').checked = g.checked;
            row.querySelector('select').value = g.priority;
            if(row.querySelector('input[type="text"]')) row.querySelector('input[type="text"]').value = g.goal;
        });
    },

    // 保存
    saveOrder() {
        const form = document.getElementById('order-form');
        const name = form.userName.value;
        if (!name) return alert('氏名を入力してください');

        const orderData = {
            id: this.currentOrderId || Date.now().toString(),
            date: new Date().toLocaleDateString('ja-JP'),
            diseases: Array.from(form.querySelectorAll('input[name="disease"]:checked')).map(cb => cb.value),
            symptoms: Array.from(form.querySelectorAll('input[name="symptom"]:checked')).map(cb => cb.value),
            restriction: form.restriction.value,
            restrictionDetail: form.restrictionDetail.value,
            infoSharing: form.infoSharing.value,
            staffComment: form.staffComment.value,
            goals: Array.from(document.querySelectorAll('#goal-table-body tr')).map(tr => ({
                course: tr.cells[1].innerText,
                goal: tr.cells[2].innerText || tr.cells[2].querySelector('input')?.value || "",
                checked: tr.cells[0].querySelector('input').checked,
                priority: tr.cells[3].querySelector('select').value
            }))
        };

        let patient = this.patients.find(p => p.name === name);
        if (!patient) {
            patient = { id: Date.now().toString(), name, careLevel: form.careLevel.value, careManager: form.careManager.value, orders: [] };
            this.patients.push(patient);
        } else {
            patient.careLevel = form.careLevel.value;
            patient.careManager = form.careManager.value;
        }

        if (this.currentOrderId) {
            const idx = patient.orders.findIndex(o => o.id === this.currentOrderId);
            patient.orders[idx] = orderData;
        } else {
            patient.orders.push(orderData);
        }

        localStorage.setItem('reha_patients', JSON.stringify(this.patients));
        alert('データを保存しました');
        this.showMenu();
    },

    // CSVエクスポート関連
    exportCSV(rows, filename) {
        const BOM = "\uFEFF";
        const content = rows.map(r => r.map(v => `"${(v||"").toString().replace(/"/g, '""')}"`).join(",")).join("\n");
        const blob = new Blob([BOM + content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = filename; a.click();
    },

    // リハブクラウド用10カラムCSV
    getCSVRow(patient, order) {
        const checkedGoals = order.goals.filter(g => g.checked);
        return [
            patient.name,
            patient.careLevel,
            patient.careManager,
            order.diseases.join(" / "),
            order.symptoms.join(" / "),
            order.restriction + (order.restrictionDetail ? ": " + order.restrictionDetail : ""),
            checkedGoals.map(g => g.course + (g.goal ? `(${g.goal})` : "")).join(" / "),
            checkedGoals.map(g => g.priority).join(" / "),
            order.infoSharing,
            order.staffComment
        ];
    },

    exportSingleCSV() {
        const form = document.getElementById('order-form');
        const header = ["利用者名", "介護度", "担当ケアマネ", "主疾患", "症状", "運動制限", "目標", "優先順位", "情報共有事項", "職員記入"];
        // 現在のフォーム状態から仮想のorderオブジェクトを作成
        const tempOrder = {
            diseases: Array.from(form.querySelectorAll('input[name="disease"]:checked')).map(cb => cb.value),
            symptoms: Array.from(form.querySelectorAll('input[name="symptom"]:checked')).map(cb => cb.value),
            restriction: form.restriction.value,
            restrictionDetail: form.restrictionDetail.value,
            infoSharing: form.infoSharing.value,
            staffComment: form.staffComment.value,
            goals: Array.from(document.querySelectorAll('#goal-table-body tr')).map(tr => ({
                course: tr.cells[1].innerText,
                goal: tr.cells[2].innerText || tr.cells[2].querySelector('input')?.value || "",
                checked: tr.cells[0].querySelector('input').checked,
                priority: tr.cells[3].querySelector('select').value
            }))
        };
        const row = this.getCSVRow({name: form.userName.value, careLevel: form.careLevel.value, careManager: form.careManager.value}, tempOrder);
        this.exportCSV([header, row], `rehab_cloud_${form.userName.value}.csv`);
    },

    exportAllCSV() {
        const header = ["利用者名", "介護度", "担当ケアマネ", "主疾患", "症状", "運動制限", "目標", "優先順位", "情報共有事項", "職員記入"];
        const rows = [header];
        this.patients.forEach(p => {
            p.orders.forEach(o => {
                rows.push(this.getCSVRow(p, o));
            });
        });
        this.exportCSV(rows, "rehab_cloud_all_data.csv");
    },

    // 補助機能
    renderGoalTable() {
        const goals = [
            ["バランスアップ・転倒予防コース", "転ばない体をつくりたい"],
            ["歩行能力向上コース", "歩く力を良くしたい"],
            ["立ち座り強化コース", "立ち上がりを楽にしたい"],
            ["体力・活動性向上コース", "体力・筋力をつけたい"],
            ["手指巧緻性アップコース", "手先を動かしたい"],
            ["応用歩行強化コース", "階段昇降や屋外歩行"],
            ["家事動作練習コース", "家事を続けたい"],
            ["脳トレ強化コース", "物忘れ予防"],
            ["その他", ""]
        ];
        const tbody = document.getElementById('goal-table-body');
        tbody.innerHTML = '';
        goals.forEach(g => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><input type="checkbox"></td>
                <td>${g[0]}</td>
                <td class="goal-text">${g[1] || '<input type="text" placeholder="自由入力">'}</td>
                <td><select><option value="">-</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></td>
            `;
            tbody.appendChild(tr);
        });
    },

    backFromOrder() {
        if (this.currentUserId) this.showChart(this.currentUserId);
        else this.showMenu();
    },

    deleteOrder() {
        if (!confirm('このオーダーデータを完全に削除してもよろしいですか？')) return;
        const patient = this.patients.find(p => p.id === this.currentUserId);
        patient.orders = patient.orders.filter(o => o.id !== this.currentOrderId);
        localStorage.setItem('reha_patients', JSON.stringify(this.patients));
        this.showMenu();
    },

    printBlank() {
        if (confirm('入力内容をクリアして、手書き用の空白シートを印刷しますか？')) {
            const form = document.getElementById('order-form');
            form.reset();
            
            // 介護度のデフォルト選択を空にする(印刷時のみ)
            const careLevelSelect = form.querySelector('select[name="careLevel"]');
            const originalValue = careLevelSelect.value;
            const emptyOption = document.createElement('option');
            emptyOption.value = "";
            emptyOption.text = "";
            careLevelSelect.add(emptyOption, 0);
            careLevelSelect.value = "";

            // ラジオボタンの「なし」の初期チェックを外す
            const defaultRadio = form.querySelector('input[name="restriction"][value="なし"]');
            if (defaultRadio) defaultRadio.checked = false;

            this.renderGoalTable();
            window.print();
            
            // 印刷後に元に戻す
            careLevelSelect.remove(0);
            if (defaultRadio) defaultRadio.checked = true;
            alert('印刷後は再入力、または履歴から呼び出してください。');
        }
    }
};

app.init();