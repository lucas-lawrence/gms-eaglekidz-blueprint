# Tables

This table has a search pill, filters, sorting and clickable rows:

```html
<div class="data-table" data-table>
  <?!= tableTools_({
    search: 'Search and filter tasks',
    views: [{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }],
  }) ?>
  <div class="table-card">
    <table>
      <thead><tr><th data-sort>Task</th><th data-sort data-filterable>Status</th><th data-sort>Due</th></tr></thead>
      <tbody>
        <? tasks.forEach((task) => { ?>
        <tr class="clickable" data-view="<?= task.status ?>">
          <td><a class="row-link" href="<?= urlFor_('tasks/show', { id: task.id }) ?>"><?= task.title ?></a></td>
          <td><?= task.status ?></td>
          <td data-value="<?= task.due ?>"><?= display_('date', task.due) ?></td>
        </tr>
        <? }); ?>
      </tbody>
    </table>
  </div>
</div>
```

Use only the parts you need:

| Part | How to add it |
|---|---|
| Search | `tableTools_({ search: 'Search tasks' })` |
| Views | Add `views` to `tableTools_`, and `data-view` with the matching value to each row. A row can be in several views: `data-view="open mine"`. They appear in a dropdown that starts on "All", or on the view you give as `selected`. |
| Filters | `data-filterable` on the heading. Clicking the search box then offers that column, with the values found in it and "Is" or "Is not". Best for columns with a few repeated values, such as a status or an owner. If a cell has more than one value, add `data-filter="Red\|Blue"` to it. |
| Sorting | `data-sort` on the heading. Add `data-value` to a cell to sort by something other than its text, such as a date. |
| Column picker | `columns: true` in `tableTools_`, and `data-optional` on each heading people may hide. Their choice is not remembered. |
| Clickable rows | `clickable` on the row and `row-link` on its main link. Other links and buttons keep their own action. |
| Faded rows | `faded` on rows that need less attention, such as finished tasks |
| Rows put aside | `data-apart="archived\|Done"` on rows that most people don't need, such as someone who left. They appear when someone searches, or picks one of these values as a view or a filter. |
| Status dots | `badge dot` for a filled dot, `badge dot-open` for a hollow one |
| Checkboxes | `<input class="checkbox" type="checkbox">` in a `check-cell` cell. One in the heading row selects every row shown. To save something for the selected rows, put the table inside a `<form data-form="...">` and give each checkbox a name, such as `task:<id>`. |

The style guide page shows all of them together. Views, search, filters and sorting work on the rows already on the page. That suits hundreds of rows; for thousands, filter in the controller and send fewer rows.
