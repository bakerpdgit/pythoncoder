SIZE = 5
# start
for row in range(1, SIZE + 1):
    line = "{:>2} |".format(row)
    for column in range(1, SIZE + 1):
        line = line + "{:>4}".format(row * column)
    print(line)
for column in range(1, SIZE): #distractor
# end
